"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getCategoryIcon } from "@/lib/category-icons";
import type { Category } from "@/types";

interface CategorySelectorProps {
  categories: readonly Category[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}

export function CategorySelector({ categories, value, onChange, disabled }: CategorySelectorProps) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger
        aria-label="Topic category"
        className="h-11! w-full max-w-xs rounded-full border-border bg-card px-4 text-sm font-medium text-foreground shadow-soft hover:border-lavender data-[state=open]:border-lavender"
      >
        <SelectValue placeholder="Choose a category" />
      </SelectTrigger>
      <SelectContent position="popper" className="rounded-2xl p-1 shadow-lift">
        {categories.map((category) => {
          const Icon = getCategoryIcon(category.id);
          return (
            <SelectItem
              key={category.id}
              value={category.id}
              className="rounded-xl py-2.5 pl-3 text-sm focus:bg-lavender-light focus:text-primary"
            >
              <Icon className="size-4 text-primary" aria-hidden />
              {category.label}
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
