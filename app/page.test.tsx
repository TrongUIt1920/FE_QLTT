import userEvent from "@testing-library/user-event";
import { render, screen } from "@testing-library/react";
import { testApi } from "@/features/library/testing/api";
import { library, createLibraryService } from "@/features/library/services/library";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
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
beforeEach(() => {
  Object.assign(library, createLibraryService(testApi().adapter));
});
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
    expect(await screen.findAllByRole("listitem")).toHaveLength(6);
    await user.click(screen.getByRole("checkbox"));
    rerender(view());
    expect(await screen.findAllByRole("listitem")).toHaveLength(5);
    await user.click(screen.getByRole("button", { name: "Dạng danh sách" }));
    rerender(view());
    expect(screen.getByRole("button", { name: /Mắt biếc/ })).toHaveTextContent("NXB Trẻ");
    await user.type(screen.getByRole("searchbox"), "sapiens{Enter}");
    rerender(view());
    expect(await screen.findByText("Không tìm thấy sách phù hợp.")).toHaveTextContent(
      "Không tìm thấy sách",
    );
    await user.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
    rerender(view());
    expect(await screen.findAllByRole("listitem")).toHaveLength(12);
  });
  it("resets paging and sends the selected publisher id", async () => {
    window.history.replaceState(null, "", "/?page=2");
    const client = makeQueryClient();
    const view = () => (
      <QueryClientProvider client={client}>
        <LibraryApp />
      </QueryClientProvider>
    );
    const { rerender } = render(view());
    const select = await screen.findByLabelText("Nhà xuất bản");
    const id = (await library.catalog()).books[0].publisherId;
    await userEvent.selectOptions(select, id);
    rerender(view());
    await screen.findByRole("button", { name: /Mắt biếc/ });
    expect(window.location.search).toBe("?publisherId=" + id);
    expect(
      client
        .getQueryData(catalogOptions({ page: 1, publisherId: id }).queryKey)
        ?.books.every((book) => book.publisherId === id),
    ).toBe(true);
  });
  it("offers the prefetched public catalog independently of the demo dashboard", async () => {
    const { container } = render(
      <QueryClientProvider client={makeQueryClient()}>{await HomePage()}</QueryClientProvider>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Tra cứu sách");
    expect(screen.getByRole("button", { name: /Đăng nhập nội bộ/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Mắt biếc.*Còn 2 cuốn/ })).toBeInTheDocument();
    expect(await screen.findAllByRole("listitem")).toHaveLength(12);
    expect(screen.queryByText("DG001")).not.toBeInTheDocument();
    expect(await getAccessibilityViolations(container)).toEqual([]);
  });
});
