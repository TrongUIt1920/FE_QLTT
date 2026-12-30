import { Button } from "@/components/ui/Button";
import { LoadingState } from "@/components/ui/LoadingState";
export function QueryState({
  query,
}: {
  query: { isError: boolean; refetch: () => Promise<unknown> };
}) {
  return query.isError ? (
    <div role="alert" className="py-10 text-center">
      Không tải được dữ liệu.{" "}
      <Button variant="outline" onClick={() => void query.refetch()}>
        Thử lại
      </Button>
    </div>
  ) : (
    <LoadingState className="py-10" label="Đang tải dữ liệu…" />
  );
}
