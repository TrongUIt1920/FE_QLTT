import { zodResolver } from "@hookform/resolvers/zod";
import {
  BookOpen,
  ChevronDown,
  LayoutGrid,
  List,
  LoaderCircle,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/utils/cn";
import landscape from "../assets/library.webp";
import { Pagination } from "@/components/ui/Pagination";
import { useCatalog, useBook } from "../hooks/use-library";
import { useFilters } from "../navigation";
import { searchSchema, MAX_SEARCH_LENGTH } from "../schemas/library";
import type { CatalogBook } from "../types";
import { Cover } from "./Cover";
import { QueryState } from "./QueryState";

function SearchBanner({ query, search }: { query: string; search: (q: string) => void }) {
  const { register, handleSubmit } = useForm({
    values: { q: query },
    resolver: zodResolver(searchSchema),
  });
  return (
    <section className="relative isolate overflow-hidden rounded-lg bg-brand-subtle px-4 py-6 sm:px-9 sm:py-10 lg:px-12 lg:py-12">
      <Image
        src={landscape}
        alt=""
        preload
        unoptimized
        className="absolute top-0 right-0 -z-20 h-auto w-full object-cover object-top-right sm:h-full sm:w-2/3"
      />
      <div className="absolute inset-y-0 left-0 -z-10 w-4/5 bg-linear-to-r from-brand-subtle via-brand-subtle to-transparent sm:w-2/3" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-4/5 bg-linear-to-t from-brand-subtle via-brand-subtle via-60% to-transparent sm:hidden" />
      <h1 className="text-2xl font-bold tracking-tight sm:text-4xl lg:text-5xl">Tra cứu sách</h1>
      <p className="mt-2 max-w-3/5 text-sm text-foreground/90 sm:max-w-1/2 sm:text-base">
        <span className="sm:hidden">Kiểm tra số cuốn có thể mượn tại quầy.</span>
        <span className="hidden sm:inline">
          Tìm sách và kiểm tra số cuốn có thể mượn tại thư viện.
        </span>
      </p>
      <form
        role="search"
        onSubmit={handleSubmit(({ q }) => search(q))}
        className="mt-4 sm:mt-6 flex items-center gap-2 rounded-md bg-surface p-1.5 pl-3 shadow-raised focus-within:ring-2 focus-within:ring-brand sm:w-3/5 sm:gap-3 sm:pl-5 lg:w-1/2"
      >
        <Search aria-hidden className="size-5 shrink-0 text-muted" />
        <input
          {...register("q")}
          type="search"
          maxLength={MAX_SEARCH_LENGTH}
          aria-label="Tên sách hoặc tác giả"
          placeholder="Tên sách hoặc tác giả…"
          className="h-10 min-w-0 flex-1 text-sm outline-none placeholder:text-muted sm:text-base"
        />
        <Button type="submit" className="min-w-0 px-3 sm:px-6 sm:py-3" aria-label="Tìm kiếm">
          <span className="hidden sm:inline">Tìm kiếm</span>
          <span className="sm:hidden">Tìm</span>
        </Button>
      </form>
    </section>
  );
}

function Available({ book }: { book: CatalogBook }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-sm font-medium",
        book.available ? "text-success" : book.total ? "text-warning" : "text-muted",
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {book.available
        ? "Còn " + book.available + " cuốn"
        : book.total
          ? "Tạm hết"
          : "Chưa nhập cuốn"}
    </span>
  );
}
function BookDetails({ id, close }: { id: string; close: () => void }) {
  const query = useBook(id);
  const book = query.data;
  if (!book)
    return (
      <Modal title="Chi tiết sách" open onClose={close} closeLabel="Đóng">
        <QueryState query={query} />
      </Modal>
    );
  return (
    <Modal title={book.title} open onClose={close} closeLabel="Đóng">
      <div className="flex flex-col gap-5 sm:flex-row">
        <div className="mx-auto w-40 shrink-0">
          <Cover id={book.id} title={book.title} />
        </div>
        <div className="min-w-0">
          <Available book={book} />
          <dl className="mt-3 space-y-2 text-sm">
            {Object.entries({
              "Mã sách": book.id,
              "Tác giả": book.author,
              "Thể loại": book.genres.join(", "),
              "Nhà xuất bản": book.publisher,
              "Năm xuất bản": book.year,
              "Giá bìa": book.price.toLocaleString("vi-VN") + " ₫",
            }).map(([name, value]) => (
              <div key={name} className="flex gap-3">
                <dt className="w-24 shrink-0">{name}</dt>
                <dd className="font-medium wrap-anywhere text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      {book.available > 0 && (
        <p className="mt-5 flex items-center gap-3 rounded-md bg-surface-selected p-4 text-sm text-foreground">
          <BookOpen className="size-5 shrink-0 text-brand" />
          Đến quầy thư viện và cung cấp mã {book.id} để đăng ký mượn sách.
        </p>
      )}
    </Modal>
  );
}
const layoutOptions = [
  ["grid", "Dạng lưới", LayoutGrid],
  ["list", "Dạng danh sách", List],
] as const;
export function CatalogView() {
  const { params, change } = useFilters();
  const [selected, setSelected] = useState<string>();
  const q = params.get("q") ?? "",
    genre = params.get("genre") ?? "";
  const available = params.get("available") === "1",
    list = params.get("view") === "list";
  const publisherId = params.get("publisherId") ?? "";
  const page = Number(params.get("page")) || 1;
  const catalog = useCatalog({
    page,
    q: q || undefined,
    genreId: genre || undefined,
    publisherId: publisherId || undefined,
    available: available || undefined,
  });
  const books = catalog.data?.books;
  const clear = () => change({ q: "", genre: "", publisherId: "", available: "" });
  return (
    <>
      <SearchBanner query={q} search={(q) => change({ q })} />
      {!catalog.data || !books ? (
        <QueryState query={catalog} />
      ) : (
        <>
          <div className="@container relative mt-7 mb-5 flex flex-wrap items-center justify-between gap-4 sm:mt-9 sm:mb-6">
            <h2
              aria-live="polite"
              className="flex min-h-10 items-center gap-2 text-lg font-bold tracking-tight sm:gap-3 sm:text-2xl"
            >
              {q ? "Kết quả tìm kiếm" : "Danh mục sách"}
              <span className="inline-grid h-6 min-w-9 place-items-center rounded-full bg-surface-selected px-2.5 text-sm font-semibold text-brand">
                {catalog.isFetching ? (
                  <span role="status" className="inline-flex items-center gap-1.5">
                    <LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" />
                    <span className="sr-only @5xl:not-sr-only">Đang tải sách…</span>
                  </span>
                ) : (
                  catalog.data.meta.total
                )}
              </span>
            </h2>
            <div className="flex w-full flex-wrap items-center gap-3 text-sm sm:w-auto sm:gap-5">
              <label className="relative inline-flex h-10 min-w-0 flex-1 basis-36 items-center rounded-md border border-default sm:flex-auto">
                <SlidersHorizontal
                  className="pointer-events-none absolute left-3 size-4 hidden sm:block"
                  aria-hidden
                />
                <select
                  value={genre}
                  onChange={(event) => change({ genre: event.target.value })}
                  aria-label="Thể loại"
                  className="h-full w-full sm:max-w-48 cursor-pointer appearance-none truncate rounded-md bg-surface pr-8 pl-3 sm:pl-10 font-medium focus-visible:outline-brand"
                >
                  <option value="">Tất cả thể loại</option>
                  {catalog.data.genres.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 size-4" aria-hidden />
              </label>
              <label className="relative inline-flex h-10 min-w-0 flex-1 basis-36 items-center rounded-md border border-default sm:flex-auto">
                <select
                  aria-label="Nhà xuất bản"
                  className="h-full w-full sm:max-w-48 cursor-pointer appearance-none truncate rounded-md bg-surface pr-8 pl-3 focus-visible:outline-brand"
                  value={publisherId}
                  onChange={(e) => change({ publisherId: e.target.value })}
                >
                  <option value="">Tất cả nhà xuất bản</option>
                  {catalog.data.publishers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 size-4" aria-hidden />
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={available}
                  onChange={() => change({ available: available ? "" : "1" })}
                  className="size-4 cursor-pointer accent-brand"
                />
                <span>Chỉ sách có sẵn</span>
              </label>
              <div className="absolute right-0 top-0 flex rounded-md border border-default p-0.5 sm:static">
                {layoutOptions.map(([mode, label, Icon]) => {
                  const active = list === (mode === "list");
                  return (
                    <IconButton
                      key={mode}
                      aria-label={label}
                      aria-pressed={active}
                      className={cn(
                        "size-9 rounded-sm",
                        active ? "bg-surface-selected text-brand" : "text-muted",
                      )}
                      onClick={() => change({ view: mode === "grid" ? "" : mode })}
                    >
                      <Icon className="size-5" />
                    </IconButton>
                  );
                })}
              </div>
            </div>
          </div>
          {books.length ? (
            <ul
              aria-busy={catalog.isFetching}
              className={cn(
                "transition-opacity ease-standard aria-busy:opacity-70 motion-safe:aria-busy:delay-150",
                list
                  ? "divide-y divide-default"
                  : "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 lg:grid-cols-6",
              )}
            >
              {books.map((book) => (
                <li key={book.id} className="min-w-0">
                  <button
                    type="button"
                    className={cn(
                      "group flex w-full cursor-pointer gap-3 rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand",
                      list ? "items-center py-4 hover:bg-surface-subtle" : "flex-col",
                    )}
                    onClick={() => setSelected(book.id)}
                  >
                    <Cover id={book.id} title={book.title} small={list} />
                    <span className={cn("flex flex-col items-start gap-1", list && "flex-1")}>
                      <span className="leading-snug font-bold wrap-anywhere group-hover:text-brand">
                        {book.title}
                      </span>
                      <span className="text-sm text-muted">{book.author}</span>
                      {list && (
                        <span className="text-sm text-muted">
                          {book.genres.join(", ")} · {book.publisher}, {book.year}
                        </span>
                      )}
                      <Available book={book} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div
              role="status"
              className={cn(
                "space-y-4 py-12 text-center",
                catalog.isPlaceholderData && "invisible",
              )}
            >
              <p>Không tìm thấy sách phù hợp.</p>
              <Button variant="outline" onClick={clear}>
                Xóa bộ lọc
              </Button>
            </div>
          )}
          {catalog.data.meta.totalPages > 1 && (
            <Pagination
              className="mt-6"
              disabled={catalog.isPlaceholderData}
              page={catalog.data.meta.page}
              count={catalog.data.meta.totalPages}
              onChange={(_, value) => change({ page: String(value) })}
            />
          )}
          {selected && <BookDetails id={selected} close={() => setSelected(undefined)} />}
        </>
      )}
    </>
  );
}
