export interface NormalizedPrice {
  current: number;
  original?: number;
  formattedCurrent: string;
  formattedOriginal?: string;
  onSale: boolean;
  currency: string;
}

export interface ChoiceMediaItem {
  mediaId: string;
  url?: string;
}

export interface ProductChoice {
  id: string;
  name: string;
  key: string;
  colorCode?: string;
  inStock: boolean;
  visible: boolean;
  mediaItems: string[];
}

export interface ProductOption {
  id: string;
  name: string;
  key: string;
  renderType: 'SWATCH_CHOICES' | 'TEXT_CHOICES' | string;
  choices: ProductChoice[];
}

export interface ProductVariant {
  id: string;
  visible: boolean;
  choices: Record<string, string>; // { "Color": "White", "Size": "Small" }
  choiceIds: Record<string, string>; // { [optionId]: choiceId }
  price?: NormalizedPrice;
  mediaUrl?: string;
  inStock: boolean;
  preorderEnabled: boolean;
}

export interface InfoSection {
  title: string;
  description: string;
}

export interface NormalizedProduct {
  id: string;
  name: string;
  slug: string;
  plainDescription: string;
  media: string[];
  thumbnailUrl?: string;
  ribbon?: string;
  inStock: boolean;
  price: NormalizedPrice;
  options: ProductOption[];
  variants: ProductVariant[];
  infoSections: InfoSection[];
  categoryIds: string[];
  raw?: any;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  numberOfProducts?: number;
  description?: string;
  imageUrl?: string;
}

export interface CartLineItem {
  id: string;
  productId: string;
  variantId?: string;
  title: string;
  quantity: number;
  imageUrl?: string;
  price: {
    amount: string;
    formattedAmount: string;
  };
  fullPrice?: {
    amount: string;
    formattedAmount: string;
  };
  lineItemPrice: {
    amount: string;
    formattedAmount: string;
  };
  options: {
    name: string;
    value: string;
    colorCode?: string;
  }[];
  url?: string;
  inStock: boolean;
}

export interface CartData {
  id?: string;
  lineItems: CartLineItem[];
  subtotal: {
    amount: string;
    formattedAmount: string;
  };
  currency?: string;
  totalQuantity: number;
}

export interface MemberAddress {
  id?: string;
  addressLine?: string;
  addressLine2?: string;
  city?: string;
  subdivision?: string; // state/province
  postalCode?: string;
  country?: string;
}

export interface MemberProfile {
  id: string;
  email?: string;
  nickname?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  photoUrl?: string;
  addresses?: MemberAddress[];
}

export interface OrderLineItem {
  id: string;
  productName: string;
  quantity: number;
  imageUrl?: string;
  price: string;
  options?: { name: string; value: string }[];
}

export interface OrderItem {
  id: string;
  number?: string;
  createdDate: string;
  total: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  lineItems: OrderLineItem[];
}
