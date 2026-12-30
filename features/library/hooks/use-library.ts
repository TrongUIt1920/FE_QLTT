import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { catalogOptions, deskOptions, libraryKeys, userOptions } from "../queries/library";
import { library } from "../services/library";

export const useCatalog = () => useQuery(catalogOptions());
export const useSession = () => useQuery(userOptions());
export const useDesk = () => useQuery(deskOptions());

export function useLogin() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: library.login,
    gcTime: 0,
    onSuccess: (user) => {
      client.removeQueries({ queryKey: libraryKeys.desk() });
      client.setQueryData(userOptions().queryKey, user);
    },
  });
}
export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: library.logout,
    onSuccess: () => {
      client.setQueryData(userOptions().queryKey, null);
      client.removeQueries({ queryKey: libraryKeys.desk() });
    },
  });
}
export function useCommand() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (
      input: Parameters<typeof library.execute>[0] | { action: "upload"; file: File },
    ) =>
      library.execute(
        input.action === "upload" ? { action: "import", csv: await input.file.text() } : input,
      ),
    gcTime: 0,
    onSuccess: async (_, command) => {
      const keys: (readonly string[])[] = [libraryKeys.desk()];
      if (command.action === "saveStaff") keys.push(libraryKeys.user());
      else if (
        command.action !== "saveReader" &&
        command.action !== "import" &&
        command.action !== "upload"
      )
        keys.push(libraryKeys.catalog());
      await Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey })));
    },
  });
}
