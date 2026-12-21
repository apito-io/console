import React from "react";
import { Button, Dropdown, type MenuProps } from "antd";
import { Ellipsis } from "lucide-react";

interface RowMenuProps {
  /** What the menu acts on, for screen readers: "Actions for Demo Shop". */
  label: string;
  items: NonNullable<MenuProps["items"]>;
  loading?: boolean;
  disabled?: boolean;
}

/** The "more" button at the end of a table row. Clicks here never open the row. */
const RowMenu: React.FC<RowMenuProps> = ({ label, items, loading, disabled }) => (
  <span onClick={(event) => event.stopPropagation()}>
    <Dropdown trigger={["click"]} placement="bottomRight" disabled={disabled} menu={{ items }}>
      <Button
        type="text"
        aria-label={`Actions for ${label}`}
        loading={loading}
        icon={<Ellipsis size={16} strokeWidth={1.75} />}
      />
    </Dropdown>
  </span>
);

export default RowMenu;
