import React from "react";
import { Dropdown } from "antd";
import type { MenuProps } from "antd";
import { ChevronsUpDown, LogOut, User } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { useLocation, useNavigate } from "../../router/navigation";

interface AccountMenuProps {
  /** `card` is the full row in the sidebar, `avatar` the round button in the top bar. */
  variant: "card" | "avatar";
}

/** Signed-in user with links to the account page and sign-out. */
const AccountMenu: React.FC<AccountMenuProps> = ({ variant }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { handleLogout, decodeTokenData } = useAuth();
  const email = decodeTokenData()?.email ?? "";
  const name = email.split("@")[0] || "Account";

  const items: MenuProps["items"] = [
    {
      key: "account",
      label: "Account",
      icon: <User size={14} />,
      onClick: () => navigate("/accounts"),
    },
    { type: "divider" },
    {
      key: "logout",
      label: "Log out",
      icon: <LogOut size={14} />,
      onClick: handleLogout,
    },
  ];
  const avatar = (
    <span className="console-topbar-user-avatar" aria-hidden>
      {name.charAt(0).toUpperCase()}
    </span>
  );

  return (
    <Dropdown
      menu={{ items }}
      trigger={["click"]}
      placement={variant === "card" ? "topLeft" : "bottomRight"}
    >
      {variant === "card" ? (
        <button
          type="button"
          className={`console-nav-item console-user-card${
            pathname === "/accounts" ? " active" : ""
          }`}
          aria-label="Account menu"
        >
          <span className="console-nav-item-main">
            {avatar}
            <span className="console-user-card-text">
              <span className="console-user-card-name">{name}</span>
              <span className="console-user-card-email">{email}</span>
            </span>
          </span>
          <ChevronsUpDown size={14} className="console-nav-chevron" />
        </button>
      ) : (
        <button type="button" className="console-topbar-user" aria-label="Account menu">
          {avatar}
        </button>
      )}
    </Dropdown>
  );
};

export default AccountMenu;
