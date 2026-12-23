export function getRouteNamespaces(pathname: string) {
  if (pathname === "/docs" || pathname.startsWith("/docs/"))
    return ["common", "landing", "guides"] as const;
  return pathname.startsWith("/studio")
    ? ([
        "common",
        "dialogs",
        "editor",
        "exportPdf",
        "inspector",
        "login",
        "setupEstimate",
        "shapes",
      ] as const)
    : pathname.startsWith("/dashboard")
      ? (["common", "dashboard", "dialogs"] as const)
      : /^\/(share|embed)\//.test(pathname)
        ? (["common", "dialogs", "editor", "share", "shapes"] as const)
        : /^\/(login|mcp)/.test(pathname)
          ? (["common", "login"] as const)
          : pathname.startsWith("/teams/")
            ? (["common", "dialogs"] as const)
            : /^\/(privacy|terms)/.test(pathname)
              ? (["common", "landing", "legal"] as const)
              : (["common", "landing"] as const);
}
