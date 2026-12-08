export type Role = "donor" | "beneficiary" | "association" | "volunteer" | "admin";
export type Lang = "fr" | "en" | "ar";
export type Category = "food" | "clothing" | "equipment" | "essentials" | "other";
export type Urgency = "low" | "medium" | "high" | "critical";
export type NeedStatus = "declared" | "validated" | "partially_covered" | "covered" | "closed" | "rejected";
export type DonationStatus = "published" | "reserved" | "collected" | "distributed" | "cancelled";
export type MatchStatus = "proposed" | "accepted" | "refused" | "cancelled";
export type Stage = "reserved" | "collected" | "distributed";
export type OperationType = "collection" | "distribution";
export type OperationStatus = "planned" | "in_progress" | "completed" | "cancelled";
export type Availability = "now" | "this_week" | "appointment";

export interface AssociationProfile {
  name: string;
  registration_number: string;
  description: string;
  address: string;
  is_validated: boolean;
  validated_at: string | null;
}

export interface User {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  display_name: string;
  role: Role;
  phone: string;
  wilaya: string;
  wilaya_name: string;
  commune: string;
  language: Lang;
  token_style: string;
  date_joined: string;
  association: AssociationProfile | null;
  is_active?: boolean;
  last_login?: string | null;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Contact {
  name: string;
  email: string;
  phone: string;
}

export interface NeedListItem {
  id: number;
  title: string;
  category: Category;
  quantity: number;
  quantity_covered: number;
  quantity_remaining: number;
  progress: number;
  unit: string;
  wilaya: string;
  wilaya_name: string;
  commune: string;
  urgency: Urgency;
  status: NeedStatus;
  is_hidden: boolean;
  validator_name: string | null;
  created_at: string;
}

export interface Need extends NeedListItem {
  description: string;
  address: string | null;
  contact_phone: string | null;
  beneficiary_contact: Contact | null;
  validated_at: string | null;
  rejection_reason: string;
  updated_at: string;
  permissions: {
    is_owner?: boolean;
    can_edit?: boolean;
    can_validate?: boolean;
    can_close?: boolean;
    can_contribute?: boolean;
    can_moderate?: boolean;
  };
}

export interface DonationListItem {
  id: number;
  title: string;
  category: Category;
  quantity: number;
  quantity_reserved: number;
  quantity_available: number;
  unit: string;
  wilaya: string;
  wilaya_name: string;
  commune: string;
  donor_name: string | null;
  availability: Availability;
  expiry_date: string | null;
  photo: string | null;
  status: DonationStatus;
  is_hidden: boolean;
  created_at: string;
}

export interface Donation extends DonationListItem {
  description: string;
  pickup_address: string | null;
  contact_phone: string | null;
  donor_contact: Contact | null;
  available_until: string | null;
  updated_at: string;
  permissions: {
    is_owner?: boolean;
    can_edit?: boolean;
    can_cancel?: boolean;
    can_propose?: boolean;
    can_moderate?: boolean;
  };
}

export interface Match {
  id: number;
  donation: { id: number; title: string; unit: string; category: Category; wilaya: string; wilaya_name: string; status: DonationStatus };
  need: { id: number; title: string; unit: string; category: Category; wilaya: string; wilaya_name: string; urgency: Urgency; status: NeedStatus };
  quantity: number;
  status: MatchStatus;
  stage: Stage;
  message: string;
  proposed_by_name: string | null;
  proposed_by_role: Role;
  decided_at: string | null;
  decision_reason: string;
  created_at: string;
  permissions: { can_decide: boolean; can_cancel: boolean };
}

export interface PartyContact {
  name: string;
  phone: string;
  address: string;
  commune: string;
}

export interface OperationMatch {
  id: number;
  donation_id: number;
  donation_title: string;
  need_id: number;
  need_title: string;
  quantity: number;
  unit: string;
  stage: Stage;
  contacts: { donor: PartyContact; beneficiary: PartyContact } | null;
}

export interface Operation {
  id: number;
  type: OperationType;
  title: string;
  association_name: string;
  responsible: number;
  responsible_name: string;
  scheduled_at: string;
  wilaya: string;
  wilaya_name: string;
  location: string;
  notes: string;
  status: OperationStatus;
  max_volunteers: number;
  volunteers_count: number;
  matches: OperationMatch[];
  permissions: { can_manage: boolean; is_volunteer: boolean; can_join: boolean; can_leave: boolean };
  created_at: string;
  updated_at: string;
}

export interface HistoryEntry {
  id: number;
  object_type: "need" | "donation" | "match" | "operation";
  object_id: number;
  old_status: string;
  new_status: string;
  author_name: string;
  author_role: Role | null;
  comment: string;
  created_at: string;
}

export interface Notification {
  id: number;
  kind: string;
  params: Record<string, string | number>;
  link: string;
  is_read: boolean;
  created_at: string;
}

export interface Impact {
  points: number;
  level: "member" | "benefactor" | "ambassador" | "pillar";
  next_level: Impact["level"] | null;
  next_threshold: number | null;
  rules: { distributed_donation: number; operation: number; profile_complete: number };
}

export interface Summary {
  role: Role;
  impact: Impact;
  donations?: {
    total: number;
    by_status: Record<string, number>;
    this_month: number;
    families_helped: number;
    wilayas_reached: number;
    in_progress: number;
    pending_proposals: number;
  };
  next_operation?: { id: number; title: string; scheduled_at: string; type: OperationType } | null;
  needs?: { total: number; by_status: Record<string, number>; open: number; items_received: number; pending_proposals: number };
  association?: {
    is_validated: boolean;
    needs_to_validate: number;
    needs_validated: number;
    pending_matches: number;
    ready_for_collection: number;
    ready_for_distribution: number;
    operations: Record<string, number>;
  };
  volunteer?: { joined: number; upcoming: number; completed: number; open_operations: number };
  admin?: AdminStats["totals"];
}

export interface PublicStats {
  associations_validated: number;
  members: number;
  active_wilayas: number;
  needs_published: number;
  needs_covered: number;
  donations_distributed: number;
  items_distributed: number;
}

export interface AdminStats {
  totals: {
    users: number;
    users_active: number;
    associations_pending: number;
    associations_validated: number;
    needs_active: number;
    needs_to_validate: number;
    donations_distributed: number;
    hidden_contents: number;
  };
  users_by_role: Record<string, number>;
  needs_by_status: Record<string, number>;
  needs_by_category: Record<string, number>;
  needs_by_urgency: Record<string, number>;
  donations_by_status: Record<string, number>;
  donations_by_category: Record<string, number>;
  matches_by_status: Record<string, number>;
  operations_by_status: Record<string, number>;
  operations_by_type: Record<string, number>;
  needs_by_wilaya: { wilaya: string; n: number }[];
}

export interface AdminAssociation {
  id: number;
  user_id: number;
  name: string;
  registration_number: string;
  description: string;
  address: string;
  email: string;
  phone: string;
  wilaya: string;
  wilaya_name: string;
  is_active: boolean;
  is_validated: boolean;
  validated_at: string | null;
  created_at: string;
}
