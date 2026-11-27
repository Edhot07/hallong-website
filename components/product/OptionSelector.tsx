"use client";

import React from "react";
import { ProductOption, ProductVariant } from "@/types/product";
import { cn } from "@/lib/utils";

interface OptionSelectorProps {
  options: ProductOption[];
  variants: ProductVariant[];
  selectedChoices: Record<string, string>; // { "Color": "White", "Size": "Small" }
  onSelectChoice: (optionName: string, choiceName: string) => void;
}

export function OptionSelector({
  options,
  variants,
  selectedChoices,
  onSelectChoice,
}: OptionSelectorProps) {
  if (!options || options.length === 0) return null;

  // Helper to check if a specific choice is in stock given currently selected other options
  const isChoiceInStock = (optionName: string, choiceName: string): boolean => {
    if (variants.length === 0) return true;

    // Build the hypothetical choice selection
    const testSelection = { ...selectedChoices, [optionName]: choiceName };

    // Find any variant that matches this selection and is in stock
    const matchingVariant = variants.find((v) => {
      // Check if all chosen options match this variant
      const matches = Object.entries(testSelection).every(
        ([opt, val]) => !v.choices[opt] || v.choices[opt] === val
      );
      return matches && v.inStock;
    });

    return Boolean(matchingVariant);
  };

  return (
    <div className="space-y-6">
      {options.map((option) => {
        const isColor =
          option.name.toLowerCase() === "color" || option.renderType === "SWATCH_CHOICES";
        const currentChoice = selectedChoices[option.name];

        return (
          <div key={option.id} className="space-y-2.5">
            {/* Header / Label */}
            <div className="flex items-center justify-between text-xs font-mono uppercase tracking-wider">
              <span className="text-zinc-500">{option.name}:</span>
              <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                {currentChoice || "Select"}
              </span>
            </div>

            {/* Options Choices */}
            {isColor ? (
              // Color Swatches
              <div className="flex flex-wrap gap-2.5 items-center">
                {option.choices.map((choice) => {
                  const isSelected = currentChoice === choice.name;
                  const inStock = isChoiceInStock(option.name, choice.name);

                  return (
                    <button
                      key={choice.id}
                      type="button"
                      onClick={() => onSelectChoice(option.name, choice.name)}
                      className={cn(
                        "group relative size-8 rounded-full flex items-center justify-center transition-all",
                        isSelected
                          ? "ring-2 ring-black ring-offset-2 dark:ring-white dark:ring-offset-black scale-105"
                          : "hover:scale-105",
                        !inStock && "opacity-40"
                      )}
                      title={`${choice.name} ${!inStock ? "(Out of stock)" : ""}`}
                    >
                      <span
                        className="size-7 rounded-full border border-zinc-300 dark:border-zinc-700 block shadow-2xs"
                        style={{ backgroundColor: choice.colorCode || "#CCCCCC" }}
                      />
                      {!inStock && (
                        <span className="absolute inset-x-1 h-[1.5px] bg-red-500 -rotate-45" />
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              // Size / Text Pills
              <div className="flex flex-wrap gap-2">
                {option.choices.map((choice) => {
                  const isSelected = currentChoice === choice.name;
                  const inStock = isChoiceInStock(option.name, choice.name);

                  return (
                    <button
                      key={choice.id}
                      type="button"
                      onClick={() => onSelectChoice(option.name, choice.name)}
                      className={cn(
                        "relative min-w-12 h-10 px-3.5 border text-xs font-mono uppercase tracking-wider transition-all select-none flex items-center justify-center",
                        isSelected
                          ? "border-black bg-black text-white font-semibold dark:border-white dark:bg-white dark:text-black"
                          : "border-zinc-200 bg-white text-zinc-900 hover:border-black dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:border-white",
                        !inStock && "opacity-45 cursor-pointer line-through text-zinc-400 bg-zinc-50 border-dashed"
                      )}
                    >
                      <span>{choice.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
