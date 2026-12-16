export const initialCollections = [
  { id: "COL-2408", farmer: "Peter Mwangi", point: "Kiambu Central", volume: 284, quality: "Grade A", time: "08:42 AM", status: "Chilled" },
  { id: "COL-2407", farmer: "Grace Wanjiku", point: "Limuru North", volume: 196, quality: "Grade A", time: "08:31 AM", status: "In transit" },
  { id: "COL-2406", farmer: "David Kamau", point: "Ruiru Collection", volume: 342, quality: "Grade B", time: "08:16 AM", status: "Chilled" },
  { id: "COL-2405", farmer: "Mary Njeri", point: "Kiambu Central", volume: 158, quality: "Grade A", time: "07:58 AM", status: "Received" },
  { id: "COL-2404", farmer: "John Kibet", point: "Thika West", volume: 221, quality: "Grade A", time: "07:44 AM", status: "Chilled" }
];

export const partnerRows = [
  { name: "Peter Mwangi", location: "Kiambu", category: "Farmer", volume: "284 L today", status: "Active" },
  { name: "Limuru North", location: "Limuru", category: "Collection point", volume: "1,840 L today", status: "Active" },
  { name: "Limuru Cooling Hub", location: "Limuru", category: "Chilling center", volume: "3.8°C", status: "On track" },
  { name: "Brookside Dairies", location: "Ruiru", category: "Processor", volume: "12,400 L received", status: "Active" },
  { name: "Karibu Market", location: "Nairobi", category: "Retailer", volume: "18 open orders", status: "Active" }
];

export const paymentRows = [
  { name: "Peter Mwangi", location: "F-00842 · 284 L", category: "Today", volume: "KSh 14,200", status: "Processing" },
  { name: "Grace Wanjiku", location: "F-00691 · 196 L", category: "Today", volume: "KSh 9,800", status: "Paid" },
  { name: "David Kamau", location: "F-00128 · 342 L", category: "Today", volume: "KSh 17,100", status: "Paid" },
  { name: "Mary Njeri", location: "F-00952 · 158 L", category: "Today", volume: "KSh 7,900", status: "Pending" },
  { name: "John Kibet", location: "F-00403 · 221 L", category: "Today", volume: "KSh 11,050", status: "Paid" }
];

export const qualityRows = [
  { name: "BAT-0892", location: "Peter Mwangi · Kiambu Central", category: "08:42 AM", volume: "284 L", status: "Grade A" },
  { name: "BAT-0891", location: "Grace Wanjiku · Limuru North", category: "08:31 AM", volume: "196 L", status: "Grade A" },
  { name: "BAT-0890", location: "David Kamau · Ruiru Collection", category: "08:16 AM", volume: "342 L", status: "Review" },
  { name: "BAT-0889", location: "Mary Njeri · Kiambu Central", category: "07:58 AM", volume: "158 L", status: "Grade A" },
  { name: "BAT-0888", location: "John Kibet · Thika West", category: "07:44 AM", volume: "221 L", status: "Grade A" }
];

export const coldChainRows = [
  { name: "Limuru Cooling Hub", location: "Limuru · CC-004", category: "Last reading 2 min ago", volume: "3.8°C", status: "On track" },
  { name: "Kiambu Milk Chiller", location: "Kiambu · CC-002", category: "Last reading 4 min ago", volume: "4.1°C", status: "On track" },
  { name: "Ruiru Bulk Tank", location: "Ruiru · CC-007", category: "Last reading 1 min ago", volume: "6.2°C", status: "Needs attention" },
  { name: "Route 04 · Brookside", location: "In transit · TR-014", category: "Last reading 6 min ago", volume: "4.4°C", status: "On track" }
];

export const activityEvents = [
  { title: "Chilling center at target", detail: "Limuru Cooling Hub · 3.8°C", time: "2 min ago", tone: "cool", icon: "snowflake" },
  { title: "Quality test passed", detail: "Batch BAT-0892 · Grade A", time: "14 min ago", tone: "good", icon: "check" },
  { title: "Route 04 departed", detail: "Kiambu → Brookside plant", time: "28 min ago", tone: "blue", icon: "truck" },
  { title: "Payment batch processed", detail: "24 farmers · KSh 186,400", time: "1 hr ago", tone: "warm", icon: "wallet" }
];
