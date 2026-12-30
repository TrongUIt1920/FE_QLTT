import { zodResolver } from "@hookform/resolvers/zod";
import { LogIn } from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/InputField";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { useLogin } from "../hooks/use-library";
import { adminOnly, firstSection, goTo, type Section } from "../navigation";
import { loginSchema, type Login } from "../schemas/library";

export default function LoginView({ target }: { target?: Section }) {
  const login = useLogin();
  const { control, handleSubmit } = useForm<Login>({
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
    </section>
  );
}
