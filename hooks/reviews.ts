import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { wixBrowserClient } from "@/lib/wix-client.browser";
import { productReviewsKey } from "@/lib/query-keys";
import type { CreateReviewValues } from "@/types/product";
import { CreateProductReview } from "@/wix-api/review";

export function useCreateProductReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (values: CreateReviewValues) =>
      CreateProductReview(wixBrowserClient, values),
    onSuccess(_review, { productId }) {
      void queryClient.invalidateQueries({
        queryKey: productReviewsKey(productId),
      });
      toast.success(
        "Review submitted — it will appear on the product page once approved.",
      );
    },
    onError(error) {
      console.error(error);
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : "Couldn't submit your review. Please try again.",
      );
    },
  });
}
