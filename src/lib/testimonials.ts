/**
 * Customer quotes for the homepage. Add only real quotes from real customers,
 * with their written permission to publish their name and business.
 * While this list is empty, the homepage shows no quotes section at all.
 */
export type Testimonial = {
  quote: string;
  name: string;
  business: string;
  /** Public URL of the customer's website, if they agreed to be linked. */
  url?: string;
  /** Date the customer gave permission (YYYY-MM-DD), for your records. */
  permission: string;
};

export const TESTIMONIALS: Testimonial[] = [];
