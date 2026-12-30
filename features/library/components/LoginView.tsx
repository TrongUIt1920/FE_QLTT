import { zodResolver } from "@hookform/resolvers/zod";
import { LogIn, UserRound, ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/InputField";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { useLogin } from "../hooks/use-library";
import { adminOnly, firstSection, goTo, type Section } from "../navigation";
import { loginSchema, type Login } from "../schemas/library";
import { samplePassword } from "../services/library";

export default function LoginView({ target }: { target?: Section }) {
  const login = useLogin();
  const { control, handleSubmit, reset } = useForm<Login>({
    defaultValues: { username: "", password: "" },
    resolver: zodResolver(loginSchema),
  });
  const submit = handleSubmit((values) =>
    login.mutate(values, {
      onSuccess: (user) =>
        goTo(target && (!adminOnly(target) || user.role === "ADMIN") ? target : firstSection),
    }),
  );
  return (
    <section className="mx-auto mt-3 max-w-md space-y-6 rounded-lg border border-default bg-surface p-5 shadow-raised sm:mt-12 sm:p-8">
      <div>
        <h1 className="text-2xl font-bold">Đăng nhập nội bộ</h1>
        <p className="mt-2 text-sm text-muted">Dành cho nhân viên và quản trị viên thư viện.</p>
      </div>
      <form onSubmit={submit} className="grid gap-5" noValidate>
        <InputField
          label="Tên đăng nhập"
          autoComplete="username"
          type="text"
          name="username"
          control={control}
        />
        <InputField
          label="Mật khẩu"
          autoComplete="current-password"
          name="password"
          type="password"
          control={control}
        />
        {login.error && <InlineAlert tone="error">{login.error.message}</InlineAlert>}
        <Button
          disabled={login.isPending}
          isLoading={login.isPending}
          startIcon={<LogIn size={18} />}
          type="submit"
        >
          Đăng nhập
        </Button>
      </form>
      <div className="space-y-3 border-t border-default pt-5">
        <h2 className="text-sm font-medium">Điền tài khoản mẫu</h2>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["nhanvien", "Nhân viên", UserRound],
              ["admin", "Admin", ShieldCheck],
            ] as const
          ).map(([username, label, Icon]) => (
            <Button
              key={username}
              variant="outline"
              startIcon={<Icon size={16} />}
              onClick={() => reset({ username, password: samplePassword })}
            >
              {label}
            </Button>
          ))}
        </div>
        <p className="text-sm text-muted">
          Bản dùng thử chỉ lưu dữ liệu cho đến khi tải lại trang. Vui lòng dùng thông tin giả lập.
        </p>
      </div>
    </section>
  );
}
