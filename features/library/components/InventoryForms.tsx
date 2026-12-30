import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, Controller } from "react-hook-form";
import { AutocompleteField } from "@/components/ui/AutocompleteField";
import { InputField } from "@/components/ui/InputField";
import { SelectBox } from "@/components/ui/SelectBox";
import { lookup, nextId, today } from "../domain";
import {
  bookSchema,
  conditions,
  copySchema,
  namedSchema,
  publisherSchema,
  type BookInput,
  type Copy,
  type Named,
} from "../schemas/library";
import type { Desk } from "../services/library";
import { Editor, useSave } from "./DeskControls";

interface Props {
  data: Desk;
  id?: string;
  close: () => void;
}
const shortSuffix = 2;
const options = (rows: Named[]) => rows.map((row) => ({ value: row.id, label: row.name }));
export function BookForm({ data, id, close }: Props) {
  const book = id ? lookup(data.books, id) : undefined;
  const mutation = useSave(close, book);
  const { control, handleSubmit } = useForm<BookInput>({
    resolver: zodResolver(bookSchema),
    defaultValues: book ?? {
      id: nextId("S", data.books),
      title: "",
      year: Number(today().split("-")[0]),
      authorId: "",
      genreIds: [],
      publisher: "",
    },
  });
  const submit = handleSubmit((value) =>
    mutation.save({ action: "saveBook", value, editing: Boolean(id) }),
  );
  return (
    <Editor
      title={id ? "Sửa đầu sách" : "Thêm đầu sách"}
      close={close}
      submit={submit}
      {...mutation}
    >
      <InputField name="id" control={control} label="Mã sách" disabled={Boolean(id)} />
      <InputField name="title" control={control} label="Tên sách" />
      <SelectBox
        name="authorId"
        label="Tác giả"
        control={control}
        options={options(data.authors)}
      />
      <InputField
        name="publisher"
        label="Nhà xuất bản"
        control={control}
        slotProps={{ htmlInput: { list: "publishers" } }}
      />
      <datalist id="publishers">
        {data.publishers.map((p) => (
          <option key={p.id} value={p.name} />
        ))}
      </datalist>
      <AutocompleteField
        control={control}
        multiple
        name="genreIds"
        label="Thể loại"
        options={data.genres.map((g) => g.id)}
        getOptionLabel={(value) => data.genres.find((item) => item.id === value)?.name ?? value}
        className="col-span-full"
        noOptionsText="Không tìm thấy thể loại"
      />
      {(["year", "price"] as const).map((name) => (
        <Controller
          key={name}
          control={control}
          name={name}
          render={({ field, fieldState }) => (
            <InputField
              {...field}
              label={name === "year" ? "Năm xuất bản" : "Giá bìa (đồng)"}
              type="number"
              error={!!fieldState.error}
              helperText={fieldState.error?.message}
              value={field.value ?? ""}
              onChange={(e) =>
                field.onChange(e.target.value === "" ? null : Number(e.target.value))
              }
            />
          )}
        />
      ))}
    </Editor>
  );
}
export function CopyForm({ data, id, close }: Props) {
  const mutation = useSave(close, id ? lookup(data.copies, id) : undefined);
  const { control, handleSubmit } = useForm<Copy>({
    resolver: zodResolver(copySchema),
    defaultValues: id
      ? lookup(data.copies, id)
      : { id: nextId("C", data.copies), bookId: "", condition: "Tốt" },
  });
  const submit = handleSubmit((value) =>
    mutation.save({ action: "saveCopy", value, editing: Boolean(id) }),
  );
  return (
    <Editor
      title={id ? "Sửa cuốn sách" : "Thêm cuốn sách"}
      close={close}
      submit={submit}
      {...mutation}
    >
      <InputField name="id" control={control} label="Mã cuốn" disabled={Boolean(id)} />
      <SelectBox
        name="condition"
        label="Tình trạng"
        control={control}
        options={conditions.map((value) => ({ value, label: value }))}
      />
      <SelectBox
        name="bookId"
        disabled={!!id && data.loans.some((l) => l.items.some((i) => i.copyId === id))}
        label="Đầu sách"
        control={control}
        className="col-span-full"
        options={data.books.map((b) => ({ value: b.id, label: b.id + " · " + b.title }))}
      />
    </Editor>
  );
}
export function NameForm({
  data,
  id,
  close,
  kind,
}: { kind: "authors" | "genres" | "publishers" } & Props) {
  const mutation = useSave(close, id ? lookup(data[kind], id) : undefined);
  const publisher = kind === "publishers";
  const author = kind === "authors";
  const { control, handleSubmit } = useForm<Named>({
    resolver: zodResolver(publisher ? publisherSchema : namedSchema),
    defaultValues: id
      ? lookup(data[kind], id)
      : { id: publisher ? "" : nextId(author ? "TG" : "TL", data[kind], shortSuffix), name: "" },
  });
  const submit = handleSubmit((value) =>
    mutation.save({ action: "saveName", kind, value, editing: Boolean(id) }),
  );
  const label = publisher ? "nhà xuất bản" : author ? "tác giả" : "thể loại";
  return (
    <Editor title={(id ? "Sửa " : "Thêm ") + label} close={close} submit={submit} {...mutation}>
      {!publisher && (
        <InputField name="id" control={control} label={"Mã " + label} disabled={Boolean(id)} />
      )}
      <InputField name="name" control={control} label={"Tên " + label} />
    </Editor>
  );
}
