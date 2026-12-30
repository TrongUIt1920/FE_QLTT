import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { LibraryApp } from "@/features/library/components/LibraryApp";
import { catalogOptions } from "@/features/library/queries/library";
import { getQueryClient } from "@/services/query/query-client";

export default async function HomePage() {
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(catalogOptions());
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <LibraryApp />
    </HydrationBoundary>
  );
}
