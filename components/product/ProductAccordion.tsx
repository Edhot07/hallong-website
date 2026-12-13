import React from "react";
import parse from "html-react-parser";
import { InfoSection } from "@/types/product";
import { Accordion, AccordionItem } from "@/components/ui/accordion";

export function ProductAccordion({
  plainDescription,
  infoSections,
}: {
  plainDescription?: string;
  infoSections?: InfoSection[];
}) {
  return (
    <Accordion className="mt-8">
      {/* Description */}
      {plainDescription && (
        <AccordionItem title="Description & Editorial Notes" defaultOpen>
          <div className="whitespace-pre-line">{parse(plainDescription)}</div>
        </AccordionItem>
      )}

      {/* Info Sections from Wix Catalog v3 */}
      {infoSections &&
        infoSections.map((sec, idx) => (
          <AccordionItem key={idx} title={sec.title}>
            <p className="whitespace-pre-line">{sec.description}</p>
          </AccordionItem>
        ))}

      {/* Shipping & Delivery policy */}
      <AccordionItem title="Shipping & Delivery">
        <p>
          We offer complimentary express shipping on all domestic orders above
          ₹1,999. Orders are dispatched within 24–48 business hours with live
          tracking provided via SMS and email. International delivery timelines
          typically range between 5–9 working days.
        </p>
      </AccordionItem>

      {/* Returns & Exchange */}
      <AccordionItem title="Returns & Complimentary Exchanges">
        <p>
          We want you to be entirely satisfied with your selection. Unworn
          garments in pristine condition with original tags intact may be
          returned or exchanged within 14 calendar days of delivery.
        </p>
      </AccordionItem>
    </Accordion>
  );
}
