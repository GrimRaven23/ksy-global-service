"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { FileText, Trash2, Copy } from "lucide-react";
import AppShell from "@/components/AppShell";
import { Card, Badge, SearchInput, SkeletonTable, EmptyState, PageHeader, FilterPills, StatusBadge, ErrorState } from "@/components/ui";
import { typeLabel, typeColor, statusLabel, relativeTime } from "@/lib/document-helpers";
import { useToast } from "@/components/Toast";
import { useConfirm } from "@/components/ConfirmDialog";
import { csrfFetch } from "@/lib/csrf";
import { fmtNum } from "@/lib/utils";

interface Doc {
  id: string;
  num: string;
  type: string;
  date: string;
  total: number;
  status: string;
  customerName?: string;
  createdAt: string;
  deliveryNotes?: { id: string; num: string }[];
  saleMode?: string;
  convertedFrom?: { id: string; num: string; type: string } | null;
  conversions?: { id: string; num: string; type: string }[];
}

export default function DocumentsPage() {
  const router = useRouter();
  const toast = useToast();
  const { confirm } = useConfirm();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadRef, setLoadRef] = useState<string | undefined>(undefined);
  const PAGE_SIZE = 100;
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "PROFORMA" | "DEFINITIVE" | "BL">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "DRAFT" | "EMISE" | "FINALIZED" | "CONVERTED" | "CANCELLED">("ALL");
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const pagesRef = useRef({ PROFORMA: 1, DEFINITIVE: 1, BL: 1 });

  // Both list APIs paginate (server max 100/page): fetch the first page of
  // each type, then "load more" appends the next pages. Previously only the
  // default 20 documents per type were ever fetched, so older documents were
  // invisible.
  const fetchList = async (type: "PROFORMA" | "DEFINITIVE" | "BL", page: number) => {
    const url =
      type === "BL"
        ? `/api/delivery?page=${page}&pageSize=${PAGE_SIZE}`
        : `/api/documents?type=${type}&page=${page}&pageSize=${PAGE_SIZE}`;
    const r = await csrfFetch(url);
    const body = await r.json().catch(() => null);
    return { ok: r.ok, body, type };
  };

  const mapDoc = (d: Record<string, unknown>, type: "PROFORMA" | "DEFINITIVE" | "BL"): Doc => ({
    id: String(d.id),
    num: String(d.num),
    type,
    date: String(d.date ?? ""),
    total: type === "BL" ? 0 : Number(d.total ?? 0),
    status: String(d.status ?? "DRAFT"),
    createdAt: String(d.createdAt ?? ""),
    customerName: String(d.customerName || ""),
    deliveryNotes: Array.isArray(d.deliveryNotes) ? (d.deliveryNotes as { id: string; num: string }[]) : [],
    saleMode: String(d.saleMode || "DIRECTE"),
    convertedFrom: (d.convertedFrom as Doc["convertedFrom"]) || null,
    conversions: Array.isArray(d.conversions) ? (d.conversions as Doc["conversions"]) : [],
  });

  const sortByCreatedAt = (list: Doc[]) =>
    [...list].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const load = () => {
    setLoading(true);
    setLoadError(null);
    setLoadRef(undefined);
    pagesRef.current = { PROFORMA: 1, DEFINITIVE: 1, BL: 1 };
    Promise.all([
      csrfFetch("/api/auth/me").then((r) => r.json()),
      fetchList("PROFORMA", 1),
      fetchList("DEFINITIVE", 1),
      fetchList("BL", 1),
    ])
      .then(([me, pf, df, bl]) => {
        if (!me.user) { router.push("/login"); return; }
        const results = [pf, df, bl];
        const failed = results.find((x) => !x.ok);
        if (failed) {
          setLoadError(failed.body?.error || "Le serveur n'a pas pu fournir la liste des documents.");
          setLoadRef(failed.body?.reference);
          setLoading(false);
          return;
        }
        const all = results.flatMap((r) => {
          const items: Record<string, unknown>[] = r.body?.items || (Array.isArray(r.body) ? r.body : []);
          return items.map((d) => mapDoc(d, r.type));
        });
        setDocs(sortByCreatedAt(all));
        setHasMore(results.some((r) => Number(r.body?.total || 0) > Number(r.body?.items?.length || 0)));
        setLoading(false);
      })
      .catch(() => {
        setLoadError("Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
        setLoading(false);
      });
  };

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const types = ["PROFORMA", "DEFINITIVE", "BL"] as const;
      const results = await Promise.all(types.map((t) => fetchList(t, pagesRef.current[t] + 1)));
      const failed = results.find((r) => !r.ok);
      if (failed) {
        toast.error(failed.body?.error || "Le serveur n'a pas pu fournir la suite de la liste.");
        return;
      }
      const added = results.flatMap((r) => {
        const items: Record<string, unknown>[] = r.body?.items || [];
        return items.map((d) => mapDoc(d, r.type));
      });
      if (added.length > 0) {
        setDocs((prev) => sortByCreatedAt([...prev, ...added]));
      }
      const totals = results.map((r) => Number(r.body?.total || 0));
      types.forEach((t) => { pagesRef.current[t] += 1; });
      setHasMore(totals.some((total, i) => total > pagesRef.current[types[i]!] * PAGE_SIZE));
    } catch {
      toast.error("Impossible de charger la suite de la liste.");
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(load, [router]);

  const filtered = useMemo(() => {
    const isFinalized = (s: string) => s === "EMISE" || s === "FINALIZED";
    return docs.filter((d) => {
      if (typeFilter !== "ALL" && d.type !== typeFilter) return false;
      if (statusFilter !== "ALL") {
        if (statusFilter === "EMISE" || statusFilter === "FINALIZED") {
          if (!isFinalized(d.status)) return false;
        } else if (d.status !== statusFilter) return false;
      }
      if (search) {
        const q = search.toLowerCase();
        if (!d.num.toLowerCase().includes(q) && !(d.customerName || "").toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [docs, typeFilter, statusFilter, search]);

  const handleDelete = async (doc: Doc) => {
    const locked = doc.status !== "DRAFT" && doc.status !== "CANCELLED";
    const linked = doc.type === "DEFINITIVE" && doc.deliveryNotes && doc.deliveryNotes.length > 0;

    // Only drafts and cancelled documents are deletable (server enforces the
    // same rule): don't offer a confirm dialog that would end in a 403.
    if (locked) {
      toast.warning(
        `« ${doc.num} » (${statusLabel(doc.status)}) ne peut pas être supprimé. Seuls les brouillons et les documents annulés peuvent l'être : annulez d'abord le document, puis réessayez.`
      );
      return;
    }

    const ok = await confirm(
      linked
        ? `« ${doc.num} » est lié au bon de livraison ${doc.deliveryNotes![0]!.num}. Supprimez d'abord le bon de livraison, puis cette facture. Voulez-vous vraiment continuer ?`
        : `Supprimer « ${doc.num} » ? Cette action est irréversible.`
    );
    if (!ok) return;
    const endpoint = doc.type === "BL" ? "/api/delivery" : "/api/documents";
    const res = await csrfFetch(`${endpoint}?id=${doc.id}`, { method: "DELETE" });
    if (res.ok) {
      setDocs((prev) => prev.filter((d) => d.id !== doc.id));
      toast.success("Document supprimé");
    } else {
      const err = await res.json().catch(() => ({ error: "Erreur lors de la suppression" }));
      toast.error(err.error || "Erreur lors de la suppression");
    }
  };

  const openDoc = (d: Doc) => {
    if (d.type === "BL") router.push(`/bl?id=${d.id}`);
    else router.push(`/${d.type === "PROFORMA" ? "proforma" : "definitive"}?id=${d.id}`);
  };

  const handleCreateBL = async (doc: Doc) => {
    const ok = await confirm(`Créer un Bon de Livraison pour ${doc.num} ?`);
    if (!ok) return;
    const res = await csrfFetch("/api/documents/create-bl", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentId: doc.id }),
    });
    if (res.ok) {
      const bl = await res.json();
      toast.success("Bon de livraison créé");
      router.push(`/bl?id=${bl.id}`);
    } else {
      const err = await res.json().catch(() => ({ error: "Erreur lors de la création du BL" }));
      toast.error(err.error || "Erreur lors de la création du BL");
    }
  };

  const handleDuplicate = async (doc: Doc) => {
    if (doc.type === "BL") return;
    const ok = await confirm(`Dupliquer « ${doc.num} » comme brouillon ?`);
    if (!ok) return;
    const res = await csrfFetch("/api/documents/duplicate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentId: doc.id }),
    });
    if (res.ok) {
      const copy = await res.json();
      toast.success(`Document dupliqué : ${copy.num}`);
      router.push(`/${doc.type === "PROFORMA" ? "proforma" : "definitive"}?id=${copy.id}`);
    } else {
      const err = await res.json().catch(() => ({ error: "Erreur lors de la duplication" }));
      toast.error(err.error || "Erreur lors de la duplication");
    }
  };

  return (
    <AppShell>
      <PageHeader title="Tous les documents" backHref="/">
        <Badge color="bg-navy/10 text-navy dark:bg-navy/20 dark:text-white">{docs.length}</Badge>
      </PageHeader>

      <div className="max-w-7xl mx-auto px-4 sm:px-5 lg:px-6 py-4 sm:py-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <SearchInput value={search} onChange={setSearch} placeholder="Rechercher par numéro ou client..." />
          </div>
        </div>

        <FilterPills
          groups={[
            {
              label: "Type",
              options: [
                { value: "ALL", label: "Tous" },
                { value: "PROFORMA", label: typeLabel("PROFORMA") },
                { value: "DEFINITIVE", label: typeLabel("DEFINITIVE") },
                { value: "BL", label: "BL" },
              ],
              selected: typeFilter,
              onChange: (v) => setTypeFilter(v as typeof typeFilter),
            },
            {
              label: "Statut",
              options: [
                { value: "ALL", label: "Tous" },
                { value: "DRAFT", label: "Brouillon" },
                { value: "EMISE", label: "Finalisée" },
                { value: "CONVERTED", label: statusLabel("CONVERTED") },
                { value: "CANCELLED", label: statusLabel("CANCELLED") },
              ],
              selected: statusFilter,
              onChange: (v) => setStatusFilter(v as typeof statusFilter),
            },
          ]}
        />

        {loading ? (
          <Card><SkeletonTable rows={8} /></Card>
        ) : loadError ? (
          <ErrorState
            title="Documents indisponibles"
            step="Chargement de la liste des documents"
            cause={loadError}
            action="Vérifiez votre connexion puis réessayez. Si le problème persiste, transmettez la référence à l'administrateur."
            onRetry={load}
            reference={loadRef}
          />
        ) : (
          <Card>
            {filtered.length === 0 ? (
              <EmptyState icon={<FileText className="w-10 h-10" />} message={search || typeFilter !== "ALL" || statusFilter !== "ALL" ? "Aucun document ne correspond à ces critères. Modifiez les filtres ou créez un nouveau document." : "Aucun document pour le moment. Créez votre première facture pour démarrer."} />
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden sm:block overflow-x-auto -mx-4 sm:-mx-5 px-4 sm:px-5">
                  <table className="w-full min-w-[600px]">
                    <thead>
                      <tr className="border-b border-bdr">
                        <th scope="col" className="text-left text-[10px] sm:text-[11px] font-semibold text-txt2 uppercase tracking-wide pb-2">Num</th>
                        <th scope="col" className="text-left text-[10px] sm:text-[11px] font-semibold text-txt2 uppercase tracking-wide pb-2">Type</th>
                        <th scope="col" className="text-left text-[10px] sm:text-[11px] font-semibold text-txt2 uppercase tracking-wide pb-2 hidden md:table-cell">Date</th>
                        <th scope="col" className="text-left text-[10px] sm:text-[11px] font-semibold text-txt2 uppercase tracking-wide pb-2 hidden md:table-cell">Client</th>
                        <th scope="col" className="text-right text-[10px] sm:text-[11px] font-semibold text-txt2 uppercase tracking-wide pb-2">Total</th>
                        <th scope="col" className="text-left text-[10px] sm:text-[11px] font-semibold text-txt2 uppercase tracking-wide pb-2">Statut</th>
                        <th scope="col" className="text-left text-[10px] sm:text-[11px] font-semibold text-txt2 uppercase tracking-wide pb-2 hidden lg:table-cell">Livraison</th>
                        <th scope="col" className="text-right text-[10px] sm:text-[11px] font-semibold text-txt2 uppercase tracking-wide pb-2">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((d) => (
                        <tr key={d.id} className="border-b border-bdr/50 last:border-0 hover:bg-navy/[0.04] dark:hover:bg-white/5 transition-colors">
                          <td className="py-2.5 text-xs sm:text-sm font-semibold text-navy dark:text-white cursor-pointer" onClick={() => openDoc(d)}>{d.num}</td>
                          <td className="py-2.5"><Badge color={typeColor(d.type)}>{typeLabel(d.type)}</Badge></td>
                          <td className="py-2.5 text-xs text-txt2 hidden md:table-cell">{relativeTime(d.createdAt)}</td>
                          <td className="py-2.5 text-xs text-txt2 hidden md:table-cell">{d.customerName || "—"}</td>
                          <td className="py-2.5 text-xs sm:text-sm text-right font-semibold">{d.total > 0 ? `${fmtNum(d.total)} FCFA` : "—"}</td>
                          <td className="py-2.5">
                            <StatusBadge status={d.status} label={statusLabel(d.status)} />
                            {d.convertedFrom && (
                              <button onClick={() => router.push(`/proforma?id=${d.convertedFrom!.id}`)} className="text-[10px] text-purple-700 dark:text-purple-300 hover:underline block mt-0.5 cursor-pointer">de {d.convertedFrom.num}</button>
                            )}
                            {d.conversions && d.conversions.length > 0 && d.conversions[0] && (
                              <button onClick={() => router.push(`/definitive?id=${d.conversions![0]!.id}`)} className="text-[10px] text-purple-700 dark:text-purple-300 hover:underline block mt-0.5 cursor-pointer">→ {d.conversions[0].num}</button>
                            )}
                          </td>
                          <td className="py-2.5 text-[11px] hidden lg:table-cell">
                            {d.deliveryNotes && d.deliveryNotes.length > 0 ? (
                              <button onClick={() => router.push(`/bl?id=${d.deliveryNotes![0].id}`)} className="text-navy dark:text-white font-semibold hover:underline cursor-pointer">
                                {d.deliveryNotes![0].num}
                              </button>
                            ) : d.type === "DEFINITIVE" && d.saleMode === "LIVRAISON" ? (
                              <button onClick={() => handleCreateBL(d)} className="text-[#8a6d1f] dark:text-gold font-semibold hover:underline cursor-pointer text-[11px]">
                                + Créer BL
                              </button>
                            ) : (
                              <span className="text-txt2">—</span>
                            )}
                          </td>
                          <td className="py-2.5 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button onClick={() => openDoc(d)} className="text-[11px] sm:text-xs text-navy dark:text-white font-semibold hover:underline cursor-pointer">Ouvrir</button>
                              {d.type !== "BL" && (
                                <button onClick={() => handleDuplicate(d)} className="p-2 text-navy/50 dark:text-white/40 hover:text-navy dark:hover:text-white transition-colors cursor-pointer rounded-lg hover:bg-navy/5 dark:hover:bg-white/5" aria-label="Dupliquer ce document">
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button onClick={() => handleDelete(d)} className="p-2 text-red/60 hover:text-red transition-colors cursor-pointer rounded-lg hover:bg-red/5" aria-label="Supprimer ce document">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile card list */}
                <div className="sm:hidden space-y-2">
                  {filtered.map((d) => (
                    <div
                      key={d.id}
                      className="border border-bdr/50 rounded-lg p-3 hover:border-navy/20 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div className="min-w-0">
                           <button onClick={() => openDoc(d)} className="text-xs font-bold text-navy dark:text-white hover:underline cursor-pointer text-left">{d.num}</button>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <Badge color={typeColor(d.type)}>{typeLabel(d.type)}</Badge>
                            <StatusBadge status={d.status} label={statusLabel(d.status)} />
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {d.type !== "BL" && (
                            <button onClick={() => handleDuplicate(d)} className="p-1.5 text-navy/50 dark:text-white/40 hover:text-navy dark:hover:text-white transition-colors cursor-pointer rounded-lg hover:bg-navy/5 dark:hover:bg-white/5" aria-label="Dupliquer ce document">
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button onClick={() => handleDelete(d)} className="p-1.5 text-red/60 hover:text-red transition-colors cursor-pointer rounded-lg hover:bg-red/5" aria-label="Supprimer ce document">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      {d.customerName && (
                        <p className="text-[11px] text-txt2 mb-1 truncate">{d.customerName}</p>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-txt2">{relativeTime(d.createdAt)}</span>
                         <span className="text-xs font-bold text-navy dark:text-white">{d.total > 0 ? `${fmtNum(d.total)} FCFA` : "—"}</span>
                      </div>
                      {d.convertedFrom && (
                        <p className="text-[9px] text-purple-600 dark:text-purple-300 mt-1">de {d.convertedFrom.num}</p>
                      )}
                      {d.conversions && d.conversions.length > 0 && (
                        <p className="text-[9px] text-purple-600 dark:text-purple-300 mt-1">→ {d.conversions[0].num}</p>
                      )}
                      {d.type === "DEFINITIVE" && d.saleMode === "LIVRAISON" && !d.deliveryNotes?.length && (
                        <button onClick={() => handleCreateBL(d)} className="text-[11px] text-[#8a6d1f] dark:text-gold font-semibold hover:underline cursor-pointer mt-1">
                          + Créer BL
                        </button>
                      )}
                      {d.deliveryNotes && d.deliveryNotes.length > 0 && (
                         <button onClick={() => router.push(`/bl?id=${d.deliveryNotes![0].id}`)} className="text-[11px] text-navy dark:text-white font-semibold hover:underline cursor-pointer mt-1">
                          BL: {d.deliveryNotes[0].num}
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {hasMore && (
                  <div className="flex justify-center pt-3 border-t border-bdr/50">
                    <button
                      onClick={loadMore}
                      disabled={loadingMore}
                      className="bg-white dark:bg-surface text-navy dark:text-white border border-navy px-4 py-2 rounded-md text-xs font-semibold cursor-pointer hover:bg-navy/5 disabled:opacity-50"
                    >
                      {loadingMore ? "Chargement..." : "Charger plus de documents"}
                    </button>
                  </div>
                )}
              </>
            )}
          </Card>
        )}
      </div>
    </AppShell>
  );
}
