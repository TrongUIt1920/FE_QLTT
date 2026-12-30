"use client";
import { BookOpen, CircleHelp, LogIn, PanelsTopLeft, X } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { MAIN_CONTENT_ID } from "@/components/layout/SkipLink";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { ColorModeToggle } from "@/components/ui/ColorModeToggle/ColorModeToggle";
import { useSession } from "../hooks/use-library";
import { adminOnly, firstSection, goTo, loginPage, sectionKeys } from "../navigation";
import { CatalogView } from "./Catalog";
import { QueryState } from "./QueryState";

const DeskView = dynamic(() => import("./DeskView"));
const LoginView = dynamic(() => import("./LoginView"));

function Guide() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Hướng dẫn mượn sách"
        className="inline-flex cursor-pointer items-center gap-2 rounded-sm p-1 text-sm font-medium text-muted hover:text-brand focus-visible:outline-brand"
      >
        <CircleHelp className="size-5" aria-hidden />
        <span className="hidden sm:inline">Hướng dẫn mượn sách</span>
      </button>
      {open && (
        <Modal open title="Hướng dẫn mượn sách" closeLabel="Đóng" onClose={() => setOpen(false)}>
          <ol className="list-decimal space-y-3 pl-5">
            <li>
              Tra cứu theo tên sách hoặc tác giả. Mở chi tiết để xem mã sách và số cuốn còn có thể
              mượn.
            </li>
            <li>
              Đến quầy thư viện và cung cấp mã sách. Nhân viên sẽ tạo hồ sơ độc giả nếu bạn chưa có.
            </li>
            <li>
              Kiểm tra danh sách cuốn và hạn trả trên phiếu. Bạn có thể trả từng cuốn hoặc toàn bộ
              tại quầy.
            </li>
          </ol>
          <p className="mt-5 font-medium text-brand">
            Thư viện chỉ tiếp nhận mượn sách tại quầy. Số lượng có thể thay đổi trước khi bạn đến.
          </p>
        </Modal>
      )}
    </>
  );
}

export function LibraryApp() {
  const screen = useSearchParams().get("screen");
  const session = useSession();
  const section = sectionKeys.find((key) => key === screen);
  const user = session.data;
  const login = screen === loginPage || Boolean(section && !user);
  const desk = section && user && (!adminOnly(section) || user.role === "ADMIN") ? section : null;
  return (
    <div className="min-h-dvh bg-surface text-foreground">
      <header className="border-b border-default">
        <div className="mx-auto flex h-16 max-w-content items-center justify-between gap-1 px-3 sm:h-header sm:px-6 lg:px-10">
          <button
            type="button"
            onClick={() => goTo()}
            className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-sm text-base font-bold tracking-tight focus-visible:outline-brand sm:gap-3 sm:text-2xl"
          >
            <span className="grid size-7 place-items-center rounded-md bg-brand text-on-brand sm:size-10">
              <BookOpen className="size-5 sm:size-6" aria-hidden />
            </span>
            <span>
              Thư viện <span className="text-brand">UIT</span>
            </span>
          </button>
          <div className="flex items-center gap-1 sm:gap-4">
            {!desk && !login && <Guide />}
            <ColorModeToggle />
            <span className="hidden h-6 border-l border-default sm:block" />
            {login || desk ? (
              <Button
                variant="outline"
                onClick={() => goTo()}
                startIcon={login ? <X size={17} /> : <BookOpen size={17} />}
              >
                Tra cứu
              </Button>
            ) : (
              <Button
                onClick={() => goTo(user ? firstSection : loginPage)}
                aria-label={user ? "Quản lý" : "Đăng nhập nội bộ"}
                startIcon={
                  user ? (
                    <PanelsTopLeft size={17} />
                  ) : (
                    <LogIn size={17} className="hidden sm:block" />
                  )
                }
                className="min-w-0 px-2 text-xs whitespace-nowrap sm:px-5 sm:text-sm"
              >
                {user ? "Quản lý" : "Đăng nhập"}
                {!user && <span className="ml-1 hidden sm:inline">nội bộ</span>}
              </Button>
            )}
          </div>
        </div>
      </header>
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto max-w-content px-4 pt-5 pb-12 sm:px-6 sm:pt-7 lg:px-10"
      >
        {session.isError || ((section || login) && session.isPending) ? (
          <QueryState query={session} />
        ) : login ? (
          <LoginView target={section} />
        ) : desk && user ? (
          <DeskView section={desk} user={user} />
        ) : section ? (
          <div role="alert">
            Tài khoản này không có quyền truy cập.{" "}
            <Button variant="text" onClick={() => goTo(firstSection)}>
              Về kho sách
            </Button>
          </div>
        ) : (
          <CatalogView />
        )}
      </main>
    </div>
  );
}
