import {
  Activity, Bell, Boxes, Building2, ClipboardCheck, Droplets, Factory,
  LayoutDashboard, Milk, PackageCheck, ScanSearch, Snowflake, Store, Truck,
  Users, Wallet
} from "lucide-react";

export const roles = {
  facilityManager: {
    name: "Facility management",
    category: "Facility manager",
    user: "Facility manager",
    initials: "FM",
    title: "Facility manager",
    navigation: [
      { section: "Administration", items: [
        { label: "User management", path: "users", icon: Users }
      ] }
    ]
  },
  admin: {
    name: "DairyTrace",
    category: "Administration",
    user: "Amina Odhiambo",
    initials: "AO",
    title: "Admin",
    navigation: [
      { section: "Operations", items: [
        { label: "Dashboard", path: "overview", icon: LayoutDashboard },
        { label: "Milk collections", path: "collections", icon: Droplets, badge: "12" },
        { label: "Quality tests", path: "quality", icon: ClipboardCheck },
        { label: "Cold storage", path: "cold-chain", icon: Snowflake, badge: "2", alert: true },
        { label: "Transfers", path: "transfers", icon: Truck },
        { label: "Processing", path: "processing", icon: Factory },
        { label: "Orders", path: "orders", icon: PackageCheck }
      ] },
      { section: "People and money", items: [
        { label: "Payments", path: "payments", icon: Wallet },
        { label: "Farmers", path: "farmers", icon: Users },
        { label: "Facilities", path: "facilities", icon: Building2 }
      ] },
      { section: "Administration", items: [
        { label: "Users", path: "users", icon: Users },
        { label: "Audit log", path: "audit", icon: Activity }
      ] },
      { section: "Insight", items: [
        { label: "Trace a lot", path: "trace", icon: ScanSearch },
        { label: "Alerts", path: "alerts", icon: Bell, badge: "9+", alert: true }
      ] }
    ]
  },
  finance: {
    name: "DairyTrace",
    category: "Finance",
    user: "Finance user",
    initials: "FN",
    title: "Finance",
    navigation: [
      { section: "Operations", items: [
        { label: "Dashboard", path: "overview", icon: LayoutDashboard },
        { label: "Milk collections", path: "collections", icon: Droplets },
        { label: "Quality tests", path: "quality", icon: ClipboardCheck }
      ] },
      { section: "People and money", items: [
        { label: "Payments", path: "payments", icon: Wallet },
        { label: "Farmers", path: "farmers", icon: Users }
      ] },
      { section: "Insight", items: [{ label: "Trace a lot", path: "trace", icon: ScanSearch }, { label: "Alerts", path: "alerts", icon: Bell }] }
    ]
  },
  inspector: {
    name: "DairyTrace",
    category: "Quality inspector",
    user: "Quality inspector",
    initials: "QI",
    title: "Inspector",
    navigation: [
      { section: "Operations", items: [
        { label: "Dashboard", path: "overview", icon: LayoutDashboard },
        { label: "Milk collections", path: "collections", icon: Droplets },
        { label: "Quality tests", path: "quality", icon: ClipboardCheck },
        { label: "Cold storage", path: "cold-chain", icon: Snowflake },
        { label: "Transfers", path: "transfers", icon: Truck }
      ] },
      { section: "Network", items: [{ label: "Farmers", path: "farmers", icon: Users }, { label: "Facilities", path: "facilities", icon: Building2 }] },
      { section: "Insight", items: [{ label: "Trace a lot", path: "trace", icon: ScanSearch }, { label: "Alerts", path: "alerts", icon: Bell }] }
    ]
  },
  farmer: {
    name: "Mwangi Family Farm", category: "Farmer workspace", user: "Peter Mwangi", initials: "PM", title: "Dairy farmer",
    navigation: [{ section: "MY FARM", items: [{ label: "Farm overview", path: "overview", icon: LayoutDashboard }, { label: "My deliveries", path: "deliveries", icon: Droplets }, { label: "Quality results", path: "quality", icon: ClipboardCheck }, { label: "My payments", path: "payments", icon: Wallet }, { label: "Farm profile", path: "profile", icon: Users }] }]
  },
  collection: {
    name: "Kiambu Central", category: "Collection point", user: "Jane Wairimu", initials: "JW", title: "Collection operator",
    navigation: [{ section: "COLLECTION POINT", items: [{ label: "Point overview", path: "overview", icon: LayoutDashboard }, { label: "Milk intake", path: "intake", icon: Droplets, badge: "8" }, { label: "Quality checks", path: "quality", icon: ClipboardCheck }, { label: "Registered farmers", path: "farmers", icon: Users }, { label: "Dispatches", path: "dispatches", icon: Truck }] }]
  },
  chilling: {
    name: "Limuru Cooling Hub", category: "Chilling center", user: "Samuel Njoroge", initials: "SN", title: "Center operator",
    navigation: [{ section: "COLD CHAIN", items: [{ label: "Center overview", path: "overview", icon: LayoutDashboard }, { label: "Incoming milk", path: "inbound", icon: Droplets }, { label: "Tank inventory", path: "tanks", icon: Boxes }, { label: "Temperature log", path: "temperature", icon: Snowflake, badge: "1", alert: true }, { label: "Outgoing loads", path: "dispatches", icon: Truck }] }]
  },
  processor: {
    name: "Brookside Dairies", category: "Processing plant", user: "Mercy Atieno", initials: "MA", title: "Plant supervisor",
    navigation: [{ section: "PROCESSING", items: [{ label: "Plant overview", path: "overview", icon: LayoutDashboard }, { label: "Milk receiving", path: "receiving", icon: Droplets }, { label: "Production batches", path: "production", icon: Factory }, { label: "Inventory", path: "inventory", icon: Boxes }, { label: "Retailer orders", path: "orders", icon: PackageCheck }] }]
  },
  retailer: {
    name: "Karibu Market", category: "Retailer workspace", user: "David Otieno", initials: "DO", title: "Store manager",
    navigation: [{ section: "MY STORE", items: [{ label: "Store overview", path: "overview", icon: LayoutDashboard }, { label: "Product catalog", path: "catalog", icon: Store }, { label: "My orders", path: "orders", icon: PackageCheck, badge: "3" }, { label: "Stock levels", path: "stock", icon: Boxes }, { label: "Deliveries", path: "deliveries", icon: Truck }] }]
  }
};

export function getRole(roleKey) {
  return roles[roleKey] || roles.admin;
}

export function workspaceRoleForUser(role) {
  return ({
    admin: "admin",
    facility_manager: "facilityManager",
    finance: "finance",
    collection_clerk: "collection",
    chilling_manager: "chilling",
    inspector: "inspector",
    processor: "processor",
    retailer: "retailer",
    farmer: "farmer"
  })[role] || "admin";
}
