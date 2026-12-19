"use client";

import Image from "next/image";
import Link from "@/components/LocalizedLink";
import { PLACEHOLDER_CATEGORY_IMAGE } from "@/lib/products/mappers";
import { type CategorySummary } from "@/lib/products/types";
import { useLanguage } from "@/context/LanguageContext";
import { resolveCategoryName } from "@/lib/products/resolve-copy";
import { shouldOptimizeImage } from "@/lib/images";

interface CategoryGridProps {
  categories: CategorySummary[];
  className?: string;
  columns?: "home" | "page";
}

const CategoryGrid = ({
  categories,
  className = "",
  columns = "page",
}: CategoryGridProps) => {
  const { t, language } = useLanguage();

  if (categories.length === 0) {
    return (
      <p className="text-center text-muted-foreground font-body">
        {t("categories.empty")}
      </p>
    );
  }

  const gridClass =
    columns === "home"
      ? "grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6 max-w-5xl mx-auto"
      : "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6";

  return (
    <div className={`${gridClass} ${className}`.trim()}>
      {categories.map((cat) => {
        const label = resolveCategoryName(cat, cat.translations, language);
        const src = cat.imageUrl || PLACEHOLDER_CATEGORY_IMAGE;
        return (
          <Link
            key={cat.id}
            href={`/categories/${encodeURIComponent(cat.slug)}`}
            className="group relative aspect-square rounded-lg overflow-hidden cursor-pointer border border-border hover:shadow-lg transition-shadow duration-300"
          >
            <Image
              src={src}
              alt={label}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className="object-cover transition-transform duration-500 group-hover:scale-110"
              unoptimized={!shouldOptimizeImage(src)}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-foreground/80 via-foreground/20 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-4 md:p-6">
              <h3 className="font-display text-lg md:text-xl font-semibold text-primary-foreground line-clamp-2">
                {label}
              </h3>
              <p className="font-body text-sm text-primary-foreground/60">
                {cat.count}{" "}
                {cat.count === 1 ? t("products.product_one") : t("products.product_other")}
              </p>
            </div>
          </Link>
        );
      })}
    </div>
  );
};

export default CategoryGrid;
