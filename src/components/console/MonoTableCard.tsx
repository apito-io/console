import type { TableProps } from "antd";
import type { ConsoleCardProps } from "./ConsoleCard";
import DataTable from "../ui/DataTable";
import type { DataColumn } from "../ui/columns";

export interface MonoTableCardProps<T extends object>
  extends Omit<ConsoleCardProps, "children"> {
  tableProps: TableProps<T>;
}

/** Older call shape of `DataTable`. Pages move over as they are rebuilt. */
function MonoTableCard<T extends object>({
  tableProps: { columns = [], title: _title, ...table },
  title,
  extra,
  ...cardProps
}: MonoTableCardProps<T>) {
  return (
    <DataTable<T>
      {...table}
      columns={columns as DataColumn<T>[]}
      title={title}
      extra={extra}
      cardProps={cardProps}
    />
  );
}

export default MonoTableCard;
