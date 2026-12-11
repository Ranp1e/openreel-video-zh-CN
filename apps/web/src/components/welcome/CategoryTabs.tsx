import React from "react";
import {
  Play,
  Star,
  Layers,
  Type,
  Settings,
  LayoutGrid,
  Square,
} from "@/icons/lucide-compat";
import {
  SOCIAL_MEDIA_CATEGORY_INFO,
  type SocialMediaCategory,
} from "@openreel/core";
import { ToolcraftButton as Button } from "@openreel/ui";
import { useTranslation } from "react-i18next";

interface CategoryTabsProps {
  selectedCategory: SocialMediaCategory | "all";
  onSelectCategory: (category: SocialMediaCategory | "all") => void;
  categoryStats: Record<string, number>;
}

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  intro: Play,
  outro: Play,
  promo: Star,
  "lower-third": Type,
  slideshow: Layers,
  custom: Settings,
  all: LayoutGrid,
};

export const CategoryTabs: React.FC<CategoryTabsProps> = ({
  selectedCategory,
  onSelectCategory,
  categoryStats,
}) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <Button
          label={t("All")}
          onClick={() => onSelectCategory("all")}
          variant={selectedCategory === "all" ? "primary" : "secondary"}
          size="sm"
          icon={<LayoutGrid size={14} aria-hidden />}
          endContent={
            <span
              className={`text-xs ${selectedCategory === "all" ? "text-black/60" : "text-text-muted"}`}
            >
              {categoryStats.all || 0}
            </span>
          }
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all duration-200 ${
            selectedCategory === "all"
              ? "bg-primary text-black"
              : "bg-background-tertiary text-text-secondary hover:text-text-primary hover:bg-background-elevated"
          }`}
        />

        {SOCIAL_MEDIA_CATEGORY_INFO.map((category) => {
          const isActive = selectedCategory === category.id;
          const Icon = CATEGORY_ICONS[category.id] || Square;
          const count = categoryStats[category.id] || 0;

          return (
            <Button
              key={category.id}
              label={t(category.name)}
              onClick={() => onSelectCategory(category.id)}
              variant={isActive ? "primary" : "secondary"}
              size="sm"
              icon={<Icon size={14} aria-hidden />}
              endContent={
                count > 0 ? (
                  <span
                    className={`text-xs ${isActive ? "text-black/60" : "text-text-muted"}`}
                  >
                    {count}
                  </span>
                ) : undefined
              }
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all duration-200 ${
                isActive
                  ? "bg-primary text-black"
                  : "bg-background-tertiary text-text-secondary hover:text-text-primary hover:bg-background-elevated"
              }`}
            />
          );
        })}
      </div>
    </div>
  );
};

export default CategoryTabs;
