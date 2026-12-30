import { useSearchParams } from "next/navigation";
export const sections = {
  "kho-sach": "Kho sách",
  "doc-gia": "Độc giả",
  "muon-tra": "Mượn trả",
  "bao-cao": "Báo cáo",
  "nhan-vien": "Nhân viên",
  "du-lieu": "Dữ liệu",
};
export type Section = keyof typeof sections;
export const sectionKeys = Object.keys(sections).filter((key): key is Section =>
  Object.hasOwn(sections, key),
);
export const adminOnly = (section: Section) => section === "nhan-vien" || section === "du-lieu";
export const loginPage = "dang-nhap";
export const firstSection: Section = "kho-sach";
export const home = "/";
export function goTo(section?: Section | typeof loginPage) {
  window.history.pushState(null, "", section ? "?screen=" + section : home);
  window.scrollTo(0, 0);
}
export function useFilters() {
  const params = useSearchParams();
  function change(values: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    if (values.tab)
      for (const key of Array.from(next.keys())) if (key !== "screen") next.delete(key);
    if (!("view" in values) && !values.page) next.delete("page");
    for (const [name, value] of Object.entries(values)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    window.history.replaceState(null, "", next.size ? "?" + next : home);
  }
  return { params, change };
}
