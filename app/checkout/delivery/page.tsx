import type { Metadata } from "next";
import { DeliveryCheckoutContent } from "@/components/checkout/DeliveryCheckoutContent";

export const metadata: Metadata = {
  title: "Delivery Options",
};

interface DeliveryPageProps {
  searchParams: Promise<{ addressId?: string }>;
}

export default async function DeliveryPage({ searchParams }: DeliveryPageProps) {
  const { addressId } = await searchParams;
  return <DeliveryCheckoutContent addressId={addressId} />;
}
