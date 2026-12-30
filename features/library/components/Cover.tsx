import Image, { type StaticImageData } from "next/image";
import { BookOpen } from "lucide-react";
import { cn } from "@/utils/cn";
import eyes from "../assets/mat-biec.webp";
import childhood from "../assets/tuoi-tho.webp";
import chi from "../assets/chi-pheo.webp";
import red from "../assets/so-do.webp";
import cricket from "../assets/de-men.webp";
import lights from "../assets/tat-den.webp";
import alchemist from "../assets/nha-gia-kim.webp";
import friends from "../assets/dac-nhan-tam.webp";
import history from "../assets/sapiens.webp";
import norway from "../assets/rung-na-uy.webp";
import clean from "../assets/clean-code.webp";
import holmes from "../assets/sherlock.webp";

const covers: Record<string, [StaticImageData, string]> = {
  S001: [eyes, "bg-info/10"],
  S002: [childhood, "bg-warning/10"],
  S003: [chi, "bg-success/10"],
  S004: [red, "bg-error/10"],
  S005: [cricket, "bg-success/10"],
  S006: [lights, "bg-info/10"],
  S007: [alchemist, "bg-warning/10"],
  S008: [friends, "bg-error/10"],
  S009: [history, "bg-warning/10"],
  S010: [norway, "bg-error/10"],
  S011: [clean, "bg-info/10"],
  S012: [holmes, "bg-warning/10"],
};
export function Cover({
  id,
  title,
  small = false,
}: {
  id: string;
  title: string;
  small?: boolean;
}) {
  const [cover, tint] = covers[id] ?? [null, "bg-brand-subtle"];
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-md",
        tint,
        small ? "w-20 p-3" : "w-full py-5 sm:py-6",
      )}
    >
      <span
        className={cn(
          "relative block aspect-2/3 overflow-hidden rounded-xs shadow-raised transition-transform group-hover:-translate-y-1",
          small ? "w-full" : "w-2/3",
        )}
      >
        {cover ? (
          <Image alt="" src={cover} unoptimized className="size-full object-fill" />
        ) : (
          <span className="flex h-full flex-col items-center justify-center gap-2 bg-brand px-2 text-center text-sm text-on-brand">
            <BookOpen aria-hidden />
            {!small && title}
          </span>
        )}
        <span className="absolute inset-y-0 left-1 border-l border-foreground/10" />
      </span>
    </span>
  );
}
