import { useEffect, useState } from "react";
export type Site = { industry: string; location: string; address: string; sector: string; site: string };
export type Visit = Site & {
  id: string;
  faculty: string;
  person: string;
  designation: string;
  phone: string;
  email: string;
  remarks: string;
  response: string;
  followUp: string;
  revision: number;
  date: string;
};
export type Application = {
  state: "New" | "Pending" | "Changes requested" | "Rejected" | "Approved";
  revision: number;
  name: string;
  department: string;
  designation: string;
  phone: string;
  note: string;
  updated: string;
};
export type Review = Application & { email: string };
export type AccessEvent = Pick<Review, "email" | "state" | "revision" | "note" | "updated"> & {
  id: number;
  actor: string;
};
export type Member = {
  facultyId?: string;
  department: string;
  designation: string;
  name: string;
  email: string;
  active: number;
};
export type Data = {
  access?: Application;
  requests?: Review[];
  events?: AccessEvent[];
  email: string;
  name: string;
  expires: number;
  sites: Site[];
  visits: Visit[];
  faculty: Member[];
  changes: { visit: string; revision: number; previous: Visit; changed: string; editor: string }[];
  registrations: { id: string; company: string; created_at: string }[];
  links: { visit: string; registration: string }[];
};

export function useVisits(token: string, admin: boolean) {
  const [data, set] = useState<Data>();
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const [version, reset] = useState(0);
  const endpoint = admin ? "/api/admin/visits" : "/api/visits";
  useEffect(() => {
    if (!token) return;
    const c = new AbortController();
    fail("");
    fetch(endpoint, {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store",
      signal: c.signal,
      redirect: "error",
    })
      .then(async (res) => {
        if (!res.ok) {
          if (res.status === 403 || res.status === 401) set(undefined);
          throw Error(
            (await res.json()).error ||
              (res.status === 403
                ? "This account is not on the active access list. Contact the committee."
                : "Could not load visits. Please retry or sign in again."),
          );
        }
        const d = await res.json();
        if (!c.signal.aborted) set(d);
      })
      .catch((e) => {
        if (!c.signal.aborted) fail(e.message);
      });
    return () => c.abort();
  }, [token, endpoint, version]);
  async function save(body: object) {
    wait(true);
    fail("");
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        redirect: "error",
      });
      if (res.status === 401 || res.status === 403) set(undefined);
      if (!res.ok) {
        fail((await res.json()).error || "Unable to save.");
        return false;
      }
      reset((v) => v + 1);
      return true;
    } catch {
      fail("Connection interrupted. Retry to confirm the save.");
      return false;
    } finally {
      wait(false);
    }
  }
  return { data, error, busy, save, retry: () => reset((v) => v + 1) };
}
