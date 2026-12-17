const text = (value, empty = "—") => value == null || value === "" ? empty : String(value);
const nameOf = (value) => typeof value === "object" ? value?.name || value?.code || "—" : text(value);
const dateOf = (value) => value ? new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";
const titleCase = (value) => text(value).replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const arr = (value) => Array.isArray(value) ? value : [];

export function endpointForWorkspace(role, section) {
  if (section === "profile") return null;
  if (role === "farmer") {
    if (section === "deliveries") return "/me/collections";
    return null;
  }
  if (section === "payments" || section === "reports" || section === "stock") return null;

  const endpoints = {
    collections: "/collections",
    intake: "/collections",
    quality: "/quality",
    "cold-chain": "/tanks",
    temperature: "/tanks",
    tanks: "/tanks",
    inbound: "/transfers",
    dispatches: "/transfers",
    transfers: "/transfers",
    receiving: "/transfers",
    production: "/processing",
    processing: "/processing",
    inventory: role === "processor" ? "/stock" : null,
    catalog: role === "retailer" ? "/catalog" : null,
    orders: "/orders",
    deliveries: role === "retailer" ? "/orders" : null,
    partners: "/farmers",
    farmers: "/farmers",
    users: role === "admin" ? "/users?limit=100" : null,
    audit: role === "admin" ? "/audit?limit=100" : null,
    facilities: "/facilities",
    alerts: "/alerts",
  };
  return endpoints[section] || null;
}

export function mapWorkspaceRows(data, section, role) {
  if (section === "profile") {
    const user = role === "farmer" ? data?.farmer : data;
    if (!user || typeof user !== "object") return [];
    return [
      { name: "Name", location: text(user.name), status: titleCase(user.status || "active") },
      { name: "Email", location: text(user.email), status: "Account" },
      { name: "Phone", location: text(user.phone), status: "Contact" },
      { name: "Facility", location: nameOf(user.facility), status: "Assigned" },
    ];
  }

  const rows = arr(data);
  if (["collections", "intake"].includes(section) || (section === "deliveries" && role === "farmer")) {
    return rows.map((row) => ({
      name: text(row.code),
      location: `${nameOf(row.farmer)} · ${nameOf(row.facility || row.collectionPoint)}`,
      category: dateOf(row.collectedAt),
      volume: `${text(row.volumeL, "0")} L`,
      status: titleCase(row.status),
    }));
  }
  if (section === "quality") {
    return rows.map((row) => ({
      name: nameOf(row.lot),
      location: `${nameOf(row.facility)} · ${nameOf(row.tester)}`,
      category: dateOf(row.testedAt),
      volume: `${text(row.lot?.volumeL)} L`,
      status: titleCase(row.result),
    }));
  }
  if (["cold-chain", "temperature", "tanks"].includes(section)) {
    return rows.map((row) => {
      const last = row.readings?.[row.readings.length - 1];
      const temperature = last?.tempC;
      return {
        name: nameOf(row.name),
        location: nameOf(row.facility),
        category: last ? dateOf(last.at) : "No recent reading",
        volume: temperature == null ? `${text(row.loadL, "0")} L` : `${temperature}°C`,
        status: temperature == null ? "No reading" : temperature > 6 ? "Needs attention" : "On track",
      };
    });
  }
  if (section === "facilities") {
    return rows.map((row) => ({
      name: text(row.name),
      location: text(row.location?.county || row.location?.address),
      category: titleCase(row.type),
      volume: row.capacityL == null ? "—" : `${row.capacityL} L`,
      status: titleCase(row.status || "active"),
    }));
  }
  if (section === "users") {
    return rows.map((row) => ({
      id: row._id,
      name: text(row.name),
      location: text(row.email),
      category: titleCase(row.role),
      volume: nameOf(row.facility || row.farmer),
      status: titleCase(row.status || "active"),
    }));
  }
  if (section === "audit") {
    return rows.map((row) => ({
      id: row._id,
      name: text(row.actorName || row.role || "System"),
      location: titleCase(row.action),
      category: [row.entity, row.entityId].filter(Boolean).join(" · ") || "—",
      volume: dateOf(row.at),
      status: titleCase(row.role || "system"),
    }));
  }
  if (["partners", "farmers"].includes(section)) {
    return rows.map((row) => ({
      name: text(row.name),
      location: text(row.location?.county || row.location?.village || nameOf(row.collectionPoint)),
      category: row.memberNo || "Farmer",
      volume: row.phone || "—",
      status: titleCase(row.status || "active"),
    }));
  }
  if (["transfers", "dispatches", "inbound", "receiving"].includes(section)) {
    return rows.map((row) => ({
      name: text(row.code),
      location: `${nameOf(row.from)} → ${nameOf(row.to)}`,
      category: dateOf(row.dispatchedAt),
      volume: `${text(row.totalVolumeL)} L`,
      status: titleCase(row.status),
    }));
  }
  if (["processing", "production"].includes(section)) {
    return rows.map((row) => ({
      name: text(row.code),
      location: titleCase(row.product),
      category: dateOf(row.startedAt),
      volume: row.outputs?.length ? `${row.outputs.reduce((sum, output) => sum + (output.quantity || 0), 0)} ${row.outputs[0].unit}` : "—",
      status: titleCase(row.status),
    }));
  }
  if (section === "inventory") {
    return rows.map((row) => ({
      name: nameOf(row.lot),
      location: nameOf(row.tank),
      category: nameOf(row.facility),
      volume: `${text(row.volumeL, "0")} L`,
      status: titleCase(row.lot?.status),
    }));
  }
  if (section === "catalog") {
    return rows.map((row) => ({
      name: titleCase(row.product),
      location: nameOf(row.processor),
      category: row.unit,
      volume: `${text(row.available, "0")} ${text(row.unit)}`,
      status: "Available",
    }));
  }
  if (section === "orders" || section === "deliveries") {
    return rows.map((row) => ({
      id: row._id,
      name: text(row.code),
      location: role === "retailer" ? nameOf(row.processor) : role === "processor" ? nameOf(row.retailer) : `${nameOf(row.processor)} · ${nameOf(row.retailer)}`,
      category: dateOf(row.createdAt),
      volume: `${arr(row.items).length} items`,
      status: role === "retailer" ? `${titleCase(row.status)} · ${titleCase(row.payment?.status || "unpaid")}` : titleCase(row.status),
    }));
  }
  if (section === "alerts") {
    return rows.map((row) => ({
      id: row._id,
      name: text(row.code || row.type || row._id),
      location: `${nameOf(row.facility)} · ${nameOf(row.tank)}`,
      category: dateOf(row.lastSeenAt),
      volume: text(row.severity),
      status: titleCase(row.status),
    }));
  }
  return rows.map((row) => ({
    name: text(row.code || row.name || row._id),
    location: text(row.name || row.product || row.code),
    category: dateOf(row.createdAt || row.updatedAt),
    volume: text(row.volumeL || row.totalVolumeL || row.remaining),
    status: titleCase(row.status),
  }));
}

export function summaryPath(role) {
  return role === "farmer" ? "/me/summary" : "/dashboard/summary";
}

export function dashboardMetrics(summary, role) {
  const collections = summary?.collections;
  const alerts = summary?.alerts;
  const transfers = summary?.transfers;
  const processing = summary?.processing;
  const orders = summary?.orders;
  const metrics = {
    admin: [
      ["Milk collected", collections?.todayL, "L", "Today", "green"],
      ["Active farmers", collections?.activeFarmers, "", "Last 14 days", "mint"],
      ["Transfers in transit", transfers?.inTransit, "", "Across the network", "amber"],
      ["Open alerts", alerts?.open, "", "Needs review", "blue"],
    ],
    collection: [
      ["Milk received", collections?.todayL, "L", "Today", "green"],
      ["Active farmers", collections?.activeFarmers, "", "Last 14 days", "mint"],
      ["Transfers in transit", transfers?.inTransit, "", "Across the network", "amber"],
      ["Open alerts", alerts?.open, "", "Needs review", "blue"],
    ],
    chilling: [
      ["Transfers in transit", transfers?.inTransit, "", "Across the network", "green"],
      ["Tanks online", summary?.tanks?.length, "", "Connected tanks", "mint"],
      ["Open alerts", alerts?.open, "", "Needs review", "amber"],
      ["Milk collected", collections?.todayL, "L", "Today", "blue"],
    ],
    processor: [
      ["Active batches", processing?.inProgress, "", "In production", "green"],
      ["Raw milk", processing?.rawMilkL, "L", "Available", "mint"],
      ["Open orders", orders?.open, "", "Awaiting fulfilment", "amber"],
      ["Open alerts", alerts?.open, "", "Needs review", "blue"],
    ],
    retailer: [
      ["Open orders", orders?.open, "", "Awaiting delivery", "green"],
      ["Orders delivered", orders?.delivered30d, "", "Last 30 days", "mint"],
      ["Products available", summary?.catalogCount, "", "Current catalog", "amber"],
      ["Open alerts", alerts?.open, "", "Needs review", "blue"],
    ],
    farmer: [
      ["Milk delivered", summary?.last30d?.volumeL, "L", "Last 30 days", "green"],
      ["Deliveries", summary?.last30d?.lots, "", "Last 30 days", "mint"],
      ["Quality issues", summary?.last30d?.rejected, "", "Last 30 days", "amber"],
      ["Average fat", summary?.last30d?.avgFatPct, "%", "Last 30 days", "blue"],
    ],
    finance: [
      ["Milk collected", collections?.todayL, "L", "Today", "green"],
      ["Active farmers", collections?.activeFarmers, "", "Last 14 days", "mint"],
      ["Transfers in transit", transfers?.inTransit, "", "Across the network", "amber"],
      ["Open alerts", alerts?.open, "", "Needs review", "blue"],
    ],
    inspector: [
      ["Milk collected", collections?.todayL, "L", "Today", "green"],
      ["Active farmers", collections?.activeFarmers, "", "Last 14 days", "mint"],
      ["Transfers in transit", transfers?.inTransit, "", "Across the network", "amber"],
      ["Open alerts", alerts?.open, "", "Needs review", "blue"],
    ],
  };
  const chosen = metrics[role] || metrics.admin;
  return chosen.map(([title, value, unit, delta, tone]) => [
    title,
    value == null ? "—" : new Intl.NumberFormat("en-KE", { maximumFractionDigits: 2 }).format(value),
    unit,
    delta,
    tone,
  ]);
}

export function dashboardActivity(summary) {
  const alerts = arr(summary?.alerts?.recent).map((item) => ({
    title: item.title || "Operational alert",
    detail: item.message || `${nameOf(item.facility)} · ${titleCase(item.severity)}`,
    time: dateOf(item.lastSeenAt),
    tone: "warm",
    icon: "check",
  }));
  const transfers = arr(summary?.transfers?.recent).map((item) => ({
    title: `Milk transfer · ${text(item.code)}`,
    detail: `${nameOf(item.from)} → ${nameOf(item.to)}`,
    time: dateOf(item.dispatchedAt),
    tone: "blue",
    icon: "truck",
  }));
  return [...alerts, ...transfers].slice(0, 5);
}
