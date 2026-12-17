import { ClipboardCheck, Droplets, Snowflake, Users, Wallet, Factory, PackageCheck, Boxes, Truck, Store, UserRound, Activity, Milk, Building2, Bell } from "lucide-react";
import { coldChainRows, partnerRows, paymentRows, qualityRows } from "./collections.js";

export const sectionContent = {
  admin: {
    collections: { title: "Milk collection", eyebrow: "INTAKE MANAGEMENT", description: "Follow each delivery from the farm gate through collection and chilling.", icon: Droplets, action: "Record collection", columns: ["COLLECTION", "FARMER & POINT", "TIME", "VOLUME", "STATUS"], rows: "collections" },
    quality: { title: "Quality & batches", eyebrow: "QUALITY ASSURANCE", description: "Review test results and trace the quality of every collection batch.", icon: ClipboardCheck, action: "Record quality test", columns: ["BATCH", "SOURCE", "TESTED", "VOLUME", "RESULT"], rows: "quality" },
    "cold-chain": { title: "Cold chain", eyebrow: "TEMPERATURE MONITORING", description: "Keep chilled milk safe with a clear view of every tank and route.", icon: Snowflake, action: "Log temperature", columns: ["LOCATION", "ASSET", "LAST CHECK", "TEMPERATURE", "STATUS"], rows: "cold" },
    partners: { title: "Farmers & partners", eyebrow: "SUPPLY NETWORK", description: "Manage the farmers, collection points, cooling hubs, processors, and retailers connected to your cooperative.", icon: Users, action: "Add partner", columns: ["PARTNER", "LOCATION", "TYPE", "TODAY", "STATUS"], rows: "partners" },
    payments: { title: "Farmer payments", eyebrow: "PAYMENTS & STATEMENTS", description: "Review farmer statements, track payout batches, and follow payment status.", icon: Wallet, action: "Prepare payout", columns: ["FARMER", "DELIVERY", "PERIOD", "AMOUNT", "STATUS"], rows: "payments" },
    reports: { title: "Reports & insights", eyebrow: "NETWORK PERFORMANCE", description: "Understand collection, milk quality, cooling performance, and payments across your operation.", icon: Activity, action: "Export report", columns: ["REPORT", "COVERAGE", "UPDATED", "RECORDS", "STATUS"], rows: "reports" },
    transfers: { title: "Milk transfers", eyebrow: "NETWORK HANDOFFS", description: "Follow each milk load between collection points, chilling centers, and processors.", icon: Truck, action: "Create transfer", columns: ["LOAD", "ROUTE", "UPDATED", "VOLUME", "STATUS"], rows: "dispatches" },
    processing: { title: "Processing batches", eyebrow: "DAIRY PROCESSING", description: "Track milk through production and keep each finished batch connected to its source.", icon: Factory, action: "Start production batch", columns: ["BATCH", "PRODUCT", "STARTED", "OUTPUT", "STATUS"], rows: "production" },
    orders: { title: "Orders", eyebrow: "CUSTOMER FULFILLMENT", description: "Review retailer orders and follow their progress from placement to delivery.", icon: PackageCheck, action: "Create order", columns: ["ORDER", "RETAILER", "PLACED", "ITEMS", "STATUS"], rows: "orders" },
    farmers: { title: "Farmers", eyebrow: "FARMER NETWORK", description: "Review active farmers and their latest delivery activity across your cooperative.", icon: Users, action: "Add farmer", columns: ["FARMER", "LOCATION", "TYPE", "TODAY", "STATUS"], rows: "partners" },
    facilities: { title: "Facilities", eyebrow: "CONNECTED LOCATIONS", description: "Monitor collection points, chilling centers, and processing facilities in your network.", icon: Building2, action: "Add facility", columns: ["FACILITY", "LOCATION", "TYPE", "TODAY", "STATUS"], rows: "partners" },
    users: { title: "User management", eyebrow: "ADMINISTRATION", description: "Manage workspace access and invite people with the right role and facility.", icon: Users, action: "Add user", columns: ["USER", "EMAIL", "ROLE", "FACILITY", "STATUS"], rows: "users" },
    audit: { title: "Audit log", eyebrow: "ADMINISTRATION", description: "Review account, payment, and operational changes recorded across the network.", icon: Activity, action: null, columns: ["ACTOR", "ACTION", "RECORD", "DATE & TIME", "ROLE"], rows: "audit" },
    alerts: { title: "Alerts", eyebrow: "NEEDS ATTENTION", description: "Review cold-chain readings and other operational items that may need follow-up.", icon: Bell, action: "Review cold storage", columns: ["LOCATION", "ASSET", "LAST CHECK", "TEMPERATURE", "STATUS"], rows: "cold" }
  },
  farmer: {
    deliveries: { title: "My deliveries", eyebrow: "FARM MILK RECORD", description: "A transparent history of milk you have delivered to your cooperative.", icon: Droplets, action: "View statement", columns: ["DELIVERY", "COLLECTION POINT", "DATE", "VOLUME", "STATUS"], rows: "farmerDeliveries" },
    quality: { title: "My quality results", eyebrow: "MILK QUALITY", description: "See how your milk is graded and what each test means for your farm.", icon: ClipboardCheck, action: "Quality guide", columns: ["BATCH", "COLLECTION POINT", "TESTED", "VOLUME", "GRADE"], rows: "farmerQuality" },
    payments: { title: "My payments", eyebrow: "FARMER STATEMENTS", description: "Follow delivered litres through pricing, deductions, and payment to your account.", icon: Wallet, action: "Download statement", columns: ["STATEMENT", "PERIOD", "DELIVERED", "AMOUNT", "STATUS"], rows: "farmerPayments" },
    profile: { title: "Farm profile", eyebrow: "YOUR FARM DETAILS", description: "Keep your cooperative membership and milk collection details up to date.", icon: UserRound, action: "Edit farm details", columns: ["DETAIL", "CURRENT INFORMATION", "STATUS"], rows: "profile" }
  },
  collection: {
    intake: { title: "Milk intake", eyebrow: "COLLECTION POINT", description: "Register farmer deliveries and check the intake queue for this collection point.", icon: Droplets, action: "Record intake", columns: ["COLLECTION", "FARMER", "TIME", "VOLUME", "STATUS"], rows: "collections" },
    quality: { title: "Quality checks", eyebrow: "INTAKE TESTING", description: "Capture milk quality at intake and flag batches for review.", icon: ClipboardCheck, action: "New quality test", columns: ["BATCH", "FARMER", "TESTED", "VOLUME", "RESULT"], rows: "quality" },
    farmers: { title: "Registered farmers", eyebrow: "POINT MEMBERS", description: "Find the farmers delivering to this collection point and review their recent activity.", icon: Users, action: "Register farmer", columns: ["FARMER", "LOCATION", "MEMBER SINCE", "TODAY", "STATUS"], rows: "partners" },
    dispatches: { title: "Dispatches", eyebrow: "OUTGOING MILK", description: "Track sealed milk loads and handover from the collection point to the chilling center.", icon: Truck, action: "Create dispatch", columns: ["LOAD", "DESTINATION", "DEPARTED", "VOLUME", "STATUS"], rows: "dispatches" }
  },
  chilling: {
    inbound: { title: "Incoming milk", eyebrow: "RECEIVING BAY", description: "Verify incoming loads, temperature, seal, quality, and received volume.", icon: Droplets, action: "Receive a load", columns: ["LOAD", "SOURCE", "ARRIVED", "VOLUME", "STATUS"], rows: "dispatches" },
    tanks: { title: "Tank inventory", eyebrow: "CENTER CAPACITY", description: "View current tank levels and allocated milk volumes across the center.", icon: Boxes, action: "Update tank", columns: ["TANK", "CAPACITY", "CURRENT", "TEMPERATURE", "STATUS"], rows: "tanks" },
    temperature: { title: "Temperature log", eyebrow: "COLD-CHAIN SAFETY", description: "Review recent sensor readings and address any readings outside the safe range.", icon: Snowflake, action: "Log a reading", columns: ["ASSET", "LAST READING", "RECORDED", "RANGE", "STATUS"], rows: "cold" },
    dispatches: { title: "Outgoing loads", eyebrow: "PROCESSOR HANDOFF", description: "Prepare processor loads with traceable volumes and cold-chain handover details.", icon: Truck, action: "Create load", columns: ["LOAD", "DESTINATION", "DEPARTED", "VOLUME", "STATUS"], rows: "dispatches" }
  },
  processor: {
    receiving: { title: "Milk receiving", eyebrow: "PLANT INTAKE", description: "Receive chilled deliveries and reconcile volume, temperature, and batch quality.", icon: Droplets, action: "Receive delivery", columns: ["LOAD", "FROM CENTER", "ARRIVED", "VOLUME", "STATUS"], rows: "dispatches" },
    production: { title: "Production batches", eyebrow: "DAIRY PROCESSING", description: "Follow received milk through production, packaging, and finished-batch traceability.", icon: Factory, action: "Start production batch", columns: ["BATCH", "PRODUCT", "STARTED", "OUTPUT", "STATUS"], rows: "production" },
    inventory: { title: "Plant inventory", eyebrow: "RAW MILK & FINISHED GOODS", description: "Keep raw milk, packaged dairy products, and stock movements visible.", icon: Boxes, action: "Update inventory", columns: ["ITEM", "CATEGORY", "LOCATION", "ON HAND", "STATUS"], rows: "inventory" },
    orders: { title: "Retailer orders", eyebrow: "CUSTOMER FULFILLMENT", description: "Prepare and dispatch product orders for connected retail partners.", icon: PackageCheck, action: "Create order", columns: ["ORDER", "RETAILER", "PLACED", "ITEMS", "STATUS"], rows: "orders" }
  },
  retailer: {
    catalog: { title: "Product catalog", eyebrow: "STORE ASSORTMENT", description: "Browse available dairy products from your connected processors.", icon: Store, action: "Browse products", columns: ["PRODUCT", "PROCESSOR", "UNIT", "AVAILABLE", "STATUS"], rows: "catalog" },
    orders: { title: "My orders", eyebrow: "PURCHASE ORDERS", description: "Track dairy orders from confirmation through delivery to your store.", icon: PackageCheck, action: "New order", columns: ["ORDER", "PROCESSOR", "PLACED", "ITEMS", "STATUS"], rows: "orders" },
    stock: { title: "Stock levels", eyebrow: "STORE INVENTORY", description: "Keep an eye on available, low, and soon-to-expire dairy products.", icon: Boxes, action: "Update stock", columns: ["PRODUCT", "SKU", "ON HAND", "REORDER AT", "STATUS"], rows: "inventory" },
    deliveries: { title: "Deliveries", eyebrow: "INBOUND SCHEDULE", description: "See what's on the way and prepare your store to receive chilled deliveries.", icon: Truck, action: "View order catalog", columns: ["DELIVERY", "PROCESSOR", "ETA", "ITEMS", "STATUS"], rows: "dispatches" }
  }
};

for (const [role, title] of [["admin", "Organization profile"], ["collection", "Collection point profile"], ["chilling", "Chilling center profile"], ["processor", "Processing plant profile"], ["retailer", "Store profile"]]) {
  sectionContent[role].profile = {
    title,
    eyebrow: "WORKSPACE SETTINGS",
    description: "Review the organization details and contact information associated with this workspace.",
    icon: UserRound,
    action: "Edit profile",
    columns: ["DETAIL", "CURRENT INFORMATION", "STATUS"],
    rows: "profile"
  };
}

export const sectionRows = {
  collections: [
    { name: "COL-2408", location: "Peter Mwangi · Kiambu Central", category: "08:42 AM", volume: "284 L", status: "Chilled" },
    { name: "COL-2407", location: "Grace Wanjiku · Limuru North", category: "08:31 AM", volume: "196 L", status: "In transit" },
    { name: "COL-2406", location: "David Kamau · Ruiru Collection", category: "08:16 AM", volume: "342 L", status: "Chilled" },
    { name: "COL-2405", location: "Mary Njeri · Kiambu Central", category: "07:58 AM", volume: "158 L", status: "Received" }
  ],
  users: [],
  audit: [],
  quality: qualityRows, cold: coldChainRows, partners: partnerRows, payments: paymentRows,
  reports: [
    { name: "Daily collection summary", location: "All collection points", category: "Today · 6:00 AM", volume: "12,840 L", status: "Ready" },
    { name: "Quality & grading", location: "All incoming milk", category: "Today · 6:00 AM", volume: "96.8% pass", status: "Ready" },
    { name: "Farmer payout reconciliation", location: "Greenfields Co-op", category: "Dec 1 – Dec 15", volume: "KSh 482,500", status: "Ready" },
    { name: "Cold-chain compliance", location: "4 chilling centers", category: "Last 7 days", volume: "98.2% on target", status: "Ready" }
  ],
  farmerDeliveries: [
    { name: "DLV-10284", location: "Kiambu Central", category: "Today · 08:42 AM", volume: "284 L", status: "Accepted" },
    { name: "DLV-10236", location: "Kiambu Central", category: "Yesterday", volume: "261 L", status: "Paid" },
    { name: "DLV-10182", location: "Kiambu Central", category: "Dec 13", volume: "298 L", status: "Paid" },
    { name: "DLV-10120", location: "Kiambu Central", category: "Dec 12", volume: "243 L", status: "Paid" }
  ],
  farmerQuality: qualityRows.slice(0, 4), farmerPayments: paymentRows.slice(0, 4),
  profile: [
    { name: "Farm name", location: "Mwangi Family Farm", status: "Verified" },
    { name: "Cooperative member ID", location: "F-00842", status: "Active" },
    { name: "Collection point", location: "Kiambu Central", status: "Assigned" },
    { name: "Payment method", location: "M-Pesa · •••• 2481", status: "Verified" }
  ],
  dispatches: [
    { name: "LOAD-0412", location: "Limuru Cooling Hub → Brookside", category: "08:18 AM", volume: "4,280 L", status: "In transit" },
    { name: "LOAD-0411", location: "Kiambu Central → Limuru Hub", category: "07:52 AM", volume: "1,840 L", status: "Received" },
    { name: "LOAD-0410", location: "Thika West → Ruiru Bulk Tank", category: "07:35 AM", volume: "2,210 L", status: "Received" },
    { name: "LOAD-0409", location: "Ruiru Collection → Brookside", category: "Yesterday", volume: "3,680 L", status: "Complete" }
  ],
  tanks: [
    { name: "Tank A · TK-01", location: "Capacity 5,000 L", category: "Last checked 08:40 AM", volume: "3,820 L", status: "On track" },
    { name: "Tank B · TK-02", location: "Capacity 5,000 L", category: "Last checked 08:38 AM", volume: "2,640 L", status: "On track" },
    { name: "Tank C · TK-03", location: "Capacity 2,500 L", category: "Last checked 08:36 AM", volume: "410 L", status: "Low stock" }
  ],
  production: [
    { name: "BAT-PR-208", location: "Fresh whole milk · 500ml", category: "Started 07:10 AM", volume: "2,400 packs", status: "In production" },
    { name: "BAT-PR-207", location: "Mala cultured milk · 500ml", category: "Started 05:45 AM", volume: "1,860 packs", status: "Quality check" },
    { name: "BAT-PR-206", location: "Fresh whole milk · 1L", category: "Completed 06:20 AM", volume: "3,120 packs", status: "Ready" }
  ],
  inventory: [
    { name: "Fresh whole milk · 500ml", location: "Finished goods · Cold room A", category: "SKU DF-500", volume: "4,820 packs", status: "In stock" },
    { name: "Mala cultured milk · 500ml", location: "Finished goods · Cold room B", category: "SKU DM-500", volume: "1,250 packs", status: "Low stock" },
    { name: "Fresh whole milk · 1L", location: "Finished goods · Cold room A", category: "SKU DF-1000", volume: "3,480 packs", status: "In stock" }
  ],
  orders: [
    { name: "ORD-1804", location: "Karibu Market · Nairobi", category: "Placed 08:05 AM", volume: "KSh 28,400", status: "Preparing" },
    { name: "ORD-1803", location: "Fresh Basket · Kiambu", category: "Placed 07:22 AM", volume: "KSh 17,200", status: "Confirmed" },
    { name: "ORD-1802", location: "Mwangaza Stores · Ruiru", category: "Placed yesterday", volume: "KSh 42,800", status: "Delivered" }
  ],
  catalog: [
    { name: "Fresh whole milk · 500ml", location: "Brookside Dairies", category: "Pack of 12", volume: "KSh 720", status: "In stock" },
    { name: "Fresh whole milk · 1L", location: "Brookside Dairies", category: "Pack of 12", volume: "KSh 1,320", status: "In stock" },
    { name: "Mala cultured milk · 500ml", location: "Brookside Dairies", category: "Pack of 12", volume: "KSh 840", status: "Low stock" },
    { name: "Natural yoghurt · 250ml", location: "Brookside Dairies", category: "Pack of 12", volume: "KSh 1,080", status: "In stock" }
  ]
};

sectionRows.organizationProfile = [
  { name: "Organization", location: "Greenfields Co-op", status: "Verified" },
  { name: "Operations contact", location: "Grace Kamau · +254 712 000 842", status: "Active" },
  { name: "Collection network", location: "12 collection points · 4 chilling centers", status: "Connected" },
  { name: "Payout account", location: "Greenfields Co-op · •••• 6248", status: "Verified" }
];
sectionRows.collectionProfile = [
  { name: "Collection point", location: "Kiambu Central", status: "Active" },
  { name: "Operator", location: "Jane Wairimu · +254 722 000 691", status: "Verified" },
  { name: "Cooperative", location: "Greenfields Co-op", status: "Connected" },
  { name: "Cooling destination", location: "Limuru Cooling Hub · 12 km", status: "Assigned" }
];
sectionRows.chillingProfile = [
  { name: "Chilling center", location: "Limuru Cooling Hub", status: "Active" },
  { name: "Center operator", location: "Samuel Njoroge · +254 711 000 403", status: "Verified" },
  { name: "Storage capacity", location: "12,500 litres · 3 bulk tanks", status: "Available" },
  { name: "Processor route", location: "Brookside Dairies · Route 04", status: "Assigned" }
];
sectionRows.processorProfile = [
  { name: "Processing plant", location: "Brookside Dairies · Ruiru", status: "Verified" },
  { name: "Plant supervisor", location: "Mercy Atieno · +254 733 000 128", status: "Active" },
  { name: "Daily processing capacity", location: "45,000 litres", status: "Available" },
  { name: "Retail supply network", location: "28 active retailer partners", status: "Connected" }
];
sectionRows.retailerProfile = [
  { name: "Store", location: "Karibu Market · Nairobi", status: "Verified" },
  { name: "Store manager", location: "David Otieno · +254 720 000 952", status: "Active" },
  { name: "Preferred processor", location: "Brookside Dairies", status: "Connected" },
  { name: "Delivery address", location: "Westlands, Nairobi", status: "Confirmed" }
];

sectionContent.admin.profile.rows = "organizationProfile";
sectionContent.collection.profile.rows = "collectionProfile";
sectionContent.chilling.profile.rows = "chillingProfile";
sectionContent.processor.profile.rows = "processorProfile";
sectionContent.retailer.profile.rows = "retailerProfile";
sectionContent.finance = sectionContent.admin;
sectionContent.inspector = {
  collections: sectionContent.admin.collections,
  quality: sectionContent.admin.quality,
  "cold-chain": sectionContent.admin["cold-chain"],
  transfers: sectionContent.admin.transfers,
  farmers: sectionContent.admin.farmers,
  facilities: sectionContent.admin.facilities,
  alerts: sectionContent.admin.alerts,
  profile: sectionContent.admin.profile
};

const field = (key, label, placeholder = "", type = "text") => ({ key, label, placeholder, type });
const statusField = (options = ["Received", "In transit", "Complete"]) => ({ key: "status", label: "Status", type: "select", options });
export const actionFields = {
  "admin.quality": [field("name", "Batch ID", "e.g. BAT-0893"), field("location", "Farmer and collection point", "e.g. Peter Mwangi · Kiambu Central"), field("category", "Test time", "e.g. 09:15 AM"), field("volume", "Volume (litres)", "e.g. 240", "number"), statusField(["Grade A", "Grade B", "Needs review"])],
  "admin.cold-chain": [field("name", "Asset or location", "e.g. Ruiru Bulk Tank"), field("location", "Center or route", "e.g. Ruiru Cooling Center"), field("category", "Reading time", "e.g. 09:15 AM"), field("volume", "Temperature (°C)", "e.g. 3.8", "number"), statusField(["On track", "Needs attention"])],
  "admin.partners": [field("name", "Partner name", "e.g. Fresh Fields Farm"), field("location", "Location", "Town or collection point"), field("category", "Partner type", "Farmer, processor, retailer..."), field("volume", "Today's volume or activity", "e.g. 180 L"), statusField(["Active", "Pending", "Needs review"])],
  "admin.payments": [field("name", "Farmer name", "e.g. Peter Mwangi"), field("location", "Delivery reference", "e.g. 284 L · Kiambu Central"), field("category", "Payment period", "e.g. Dec 1–15"), field("volume", "Payout amount (KSh)", "e.g. 14200", "number"), statusField(["Pending", "Processing", "Paid"])],
  "collection.quality": [field("name", "Batch ID", "e.g. BAT-0893"), field("location", "Farmer", "e.g. Peter Mwangi"), field("category", "Test time", "e.g. 09:15 AM"), field("volume", "Volume (litres)", "e.g. 240", "number"), statusField(["Grade A", "Grade B", "Needs review"])],
  "chilling.temperature": [field("name", "Tank or asset", "e.g. Tank A · TK-01"), field("location", "Center", "e.g. Limuru Cooling Hub"), field("category", "Reading time", "e.g. 09:15 AM"), field("volume", "Temperature (°C)", "e.g. 3.8", "number"), statusField(["On track", "Needs attention"])],
  "chilling.tanks": [field("name", "Tank name", "e.g. Tank D · TK-04"), field("location", "Capacity", "e.g. 5000 L"), field("category", "Last checked", "e.g. 09:15 AM"), field("volume", "Current volume", "e.g. 2400 L"), statusField(["On track", "Low stock", "Cleaning"])],
  "processor.production": [field("name", "Batch ID", "e.g. BAT-PR-209"), field("location", "Product", "e.g. Fresh whole milk · 500ml"), field("category", "Start time", "e.g. 09:15 AM"), field("volume", "Planned output", "e.g. 2400 packs"), statusField(["In production", "Quality check", "Ready"])],
  "processor.inventory": [field("name", "Product or ingredient", "e.g. Fresh whole milk · 500ml"), field("location", "Storage location", "e.g. Cold room A"), field("category", "SKU", "e.g. DF-500"), field("volume", "On-hand quantity", "e.g. 2400 packs"), statusField(["In stock", "Low stock", "Out of stock"])],
  "retailer.stock": [field("name", "Product", "e.g. Fresh whole milk · 500ml"), field("location", "SKU", "e.g. DF-500"), field("category", "Reorder level", "e.g. 24 packs"), field("volume", "Current stock", "e.g. 36 packs"), statusField(["In stock", "Low stock", "Reorder"])],
  "retailer.orders": [field("name", "Order reference", "e.g. ORD-1805"), field("location", "Processor", "e.g. Brookside Dairies"), field("category", "Order date", "e.g. Today"), field("volume", "Order total (KSh)", "e.g. 28400", "number"), statusField(["Draft", "Confirmed", "Preparing"])]
};

export const roleOverviewContent = {
  admin: {
    greeting: "Good morning, Grace", summary: "Here’s what’s happening across your dairy network today.",
    metrics: [["Milk collected", "12,840", "L", "8.2%", "green", Droplets], ["Quality pass rate", "96.8", "%", "2.1%", "mint", ClipboardCheck], ["Active farmers", "1,284", "", "5.4%", "amber", Users], ["Pending payouts", "482,500", "KSh", "3.6%", "blue", Wallet]],
  },
  farmer: {
    greeting: "Good morning, Peter", summary: "Here’s your farm’s milk performance and latest cooperative updates.",
    metrics: [["Milk delivered", "284", "L today", "8.4%", "green", Droplets], ["Quality grade", "A", "today", "Consistent", "mint", ClipboardCheck], ["Month to date", "4,820", "L", "12 deliveries", "amber", Milk], ["Next payout", "42,600", "KSh", "Dec 20", "blue", Wallet]],
    rows: "farmerDeliveries", tableTitle: "My latest deliveries"
  },
  collection: {
    greeting: "Good morning, Jane", summary: "Your Kiambu Central collection point is running smoothly.",
    metrics: [["Milk received", "1,840", "L today", "8 deliveries", "green", Droplets], ["Quality pass rate", "97.2", "%", "Today", "mint", ClipboardCheck], ["Farmers served", "86", "", "12 new", "amber", Users], ["Next dispatch", "10:30", "AM", "4,280 L load", "blue", Truck]],
    rows: "collections", tableTitle: "Recent intake"
  },
  chilling: {
    greeting: "Good morning, Samuel", summary: "Your center is keeping milk cool, safe, and ready for the next handoff.",
    metrics: [["Milk in tanks", "6,870", "L", "68% capacity", "green", Droplets], ["Center temperature", "3.8", "°C", "On target", "mint", Snowflake], ["Inbound loads", "8", "today", "2 expected", "amber", Truck], ["Ready to dispatch", "4,280", "L", "1 processor order", "blue", Factory]],
    rows: "cold", tableTitle: "Center temperature checks"
  },
  processor: {
    greeting: "Good morning, Mercy", summary: "Plant operations are on track. Here’s the latest on receiving and production.",
    metrics: [["Milk received", "12,400", "L today", "3 loads", "green", Droplets], ["Active batches", "8", "", "3 product lines", "mint", Factory], ["Finished stock", "9,550", "packs", "4 products", "amber", Boxes], ["Retailer orders", "18", "open", "6 due today", "blue", PackageCheck]],
    rows: "production", tableTitle: "Production batches"
  },
  retailer: {
    greeting: "Good morning, David", summary: "Here’s the latest on your store’s dairy stock and supplier orders.",
    metrics: [["Products in stock", "18", "SKUs", "2 low stock", "green", Boxes], ["Orders on the way", "3", "deliveries", "Next 10:30 AM", "mint", Truck], ["Today's sales", "24,680", "KSh", "16% vs. yesterday", "amber", Wallet], ["Freshness score", "98", "%", "All batches safe", "blue", ClipboardCheck]],
    rows: "orders", tableTitle: "Recent supplier orders"
  }
};

roleOverviewContent.finance = {
  ...roleOverviewContent.admin,
  greeting: "Finance overview",
  summary: "Review collection activity and the cooperative’s financial operations.",
  rows: "collections",
  tableTitle: "Recent collections",
};
roleOverviewContent.inspector = {
  ...roleOverviewContent.admin,
  greeting: "Quality overview",
  summary: "Review quality, cold-chain, and traceability activity across the network.",
  rows: "quality",
  tableTitle: "Recent quality tests",
};

