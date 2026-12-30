import userEvent from "@testing-library/user-event";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClientProvider } from "@tanstack/react-query";
import { makeQueryClient } from "@/services/query/query-client";
import { getAccessibilityViolations } from "@/tests/accessibility";
import HomePage from "./page";
import { LibraryApp } from "@/features/library/components/LibraryApp";
import { catalogOptions } from "@/features/library/queries/library";

// Vitest imports asset URLs without the dimensions attached by the Next.js image loader.
vi.mock("next/image", async () => {
  const { default: Image } = await vi.importActual<typeof import("next/image")>("next/image");
  return {
    default: (props: import("next/image").ImageProps) => (
      <Image width={300} height={450} {...props} alt={props.alt} />
    ),
  };
});
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
afterEach(() => window.history.replaceState(null, "", "/"));
describe("library home", () => {
  it("filters memberships and availability in the URL and clears empty results", async () => {
    const user = userEvent.setup();
    const client = makeQueryClient();
    await client.prefetchQuery(catalogOptions());
    const view = () => (
      <QueryClientProvider client={client}>
        <LibraryApp />
      </QueryClientProvider>
    );
    const { rerender } = render(view());
    await user.selectOptions(screen.getByLabelText("Thể loại"), "TL01");
    rerender(view());
    expect(screen.getAllByRole("listitem")).toHaveLength(6);
    await user.click(screen.getByRole("checkbox"));
    rerender(view());
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    await user.click(screen.getByRole("button", { name: "Dạng danh sách" }));
    rerender(view());
    expect(screen.getByRole("button", { name: /Mắt biếc/ })).toHaveTextContent("NXB Trẻ");
    await user.type(screen.getByRole("searchbox"), "sapiens{Enter}");
    rerender(view());
    expect(screen.getByRole("status")).toHaveTextContent("Không tìm thấy sách");
    await user.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
    rerender(view());
    expect(screen.getAllByRole("listitem")).toHaveLength(12);
  });
  it("offers the prefetched public catalog independently of the demo dashboard", async () => {
    const { container } = render(
      <QueryClientProvider client={makeQueryClient()}>{await HomePage()}</QueryClientProvider>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Tra cứu sách");
    expect(screen.getByRole("button", { name: /Đăng nhập nội bộ/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Mắt biếc.*Còn 2 cuốn/ })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(12);
    expect(screen.queryByText("DG001")).not.toBeInTheDocument();
    expect(await getAccessibilityViolations(container)).toEqual([]);
  });
});
