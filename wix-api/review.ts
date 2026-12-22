import { reviews } from "@wix/reviews";
import type { WixClient } from "@/lib/wix-client.base";
import { getLoggedInMember } from "./members";
import type { CreateReviewValues } from "@/types/product";

// Wix Reviews only integrates with Wix Stores under the "stores" namespace.
const NAMESPACE = "stores";

/**
 * Submit a product review for the logged-in member using the native Wix
 * Reviews API. The review is held under moderation until it is approved
 * from the Wix dashboard (Reviews app).
 */
export async function CreateProductReview(
  wixClient: WixClient,
  { productId, rating, title, comment, media }: CreateReviewValues,
) {
  const member = await getLoggedInMember(wixClient);

  // author.contactId is required by Wix — reviews can only be written
  // for the caller's own contact.
  if (!member?.contactId) {
    throw new Error("Could not verify your account. Please log in again.");
  }

  const authorName =
    member.firstName && member.lastName
      ? `${member.firstName} ${member.lastName}`
      : member.firstName || member.lastName || member.nickname || "Anonymous";

  // Best effort: block a second submission while one is still in moderation.
  const existing = await wixClient.reviews
    .queryReviews()
    .eq("entityId", productId)
    .eq("author.contactId", member.contactId)
    .limit(1)
    .find();

  if (existing.items.length > 0) {
    throw new Error("You've already submitted a review for this product.");
  }

  try {
    return await wixClient.reviews.createReview({
      author: { authorName, contactId: member.contactId },
      entityId: productId,
      namespace: NAMESPACE,
      // Wix requires the review text in `content.body`.
      content: {
        title,
        body: comment,
        rating,
        ...(media && media.length > 0
          ? {
              media: media.map(({ url, type }) =>
                type === "video" ? { video: url } : { image: url },
              ),
            }
          : {}),
      },
    });
  } catch (error) {
    console.error("createReview failed:", error);
    throw new Error("Couldn't submit your review. Please try again.");
  }
}

export interface ProductReviewsResult {
  items: reviews.Review[];
  /** Average rating across the returned reviews (0 when there are none). */
  averageRating: number;
  count: number;
}

/**
 * APPROVED reviews for a product, newest first. Reviews still in moderation
 * are never returned, even if the query is made with an owner session.
 */
export async function getProductReviews(
  wixClient: WixClient,
  productId: string,
  limit = 100,
): Promise<ProductReviewsResult> {
  const result = await wixClient.reviews
    .queryReviews()
    .eq("entityId", productId)
    .eq(
      "moderation.moderationStatus",
      reviews.ModerationModerationStatus.APPROVED,
    )
    .descending("_createdDate")
    .limit(limit)
    .find();

  const items = result.items;
  const count = items.length;
  const averageRating = count
    ? items.reduce((sum, item) => sum + (item.content?.rating ?? 0), 0) / count
    : 0;

  return { items, averageRating, count };
}
