import Dashboard from "@/pages/Dashboard";
import { useQuery } from "@tanstack/react-query";
import type { FactureLine } from "@shared/schema";
import { useState, useRef, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Printer, Search, Receipt, X } from "lucide-react";
import logoImg from "@assets/LOGOBranding_1771926826080.png";
import { formatNum3, COMPANY, TIMBRE, nombreEnLettres, buildPrintHtml } from "@/lib/printUtils";

type FactureGroup = {
  factureNumber: string;
  bonRef: string;
  date: string;
  commercial: string;
  client: string;
  idClient: string;
  lines: FactureLine[];
  totalHt: number;
  totalTva: number;
  totalTtc: number;
  netAPayer: number;
};

function groupByFacture(lines: FactureLine[]): FactureGroup[] {
  const map = new Map<string, FactureGroup>();
  for (const line of lines) {
    if (!map.has(line.factureNumber)) {
      map.set(line.factureNumber, {
        factureNumber: line.factureNumber,
        bonRef: line.bonRef,
        date: line.date,
        commercial: line.commercial,
        client: line.client,
        idClient: line.idClient,
        lines: [],
        totalHt: 0,
        totalTva: 0,
        totalTtc: 0,
        netAPayer: 0,
      });
    }
    const g = map.get(line.factureNumber)!;
    g.lines.push(line);
    g.totalHt += line.montantHt;
    g.totalTva += line.montantTva;
    g.totalTtc += line.montantTtc;
  }
  for (const g of map.values()) {
    g.netAPayer = g.totalTtc + TIMBRE;
  }
  return Array.from(map.values()).sort((a, b) => b.factureNumber.localeCompare(a.factureNumber));
}

function buildTvaRows(lines: FactureLine[]): { base: number; tva: string; montant: number }[] {
  const map = new Map<string, { base: number; montant: number }>();
  for (const l of lines) {
    const key = l.tva;
    if (!map.has(key)) map.set(key, { base: 0, montant: 0 });
    const e = map.get(key)!;
    e.base += l.montantHt;
    e.montant += l.montantTva;
  }
  return Array.from(map.entries()).map(([tva, v]) => ({ base: v.base, tva, montant: v.montant }));
}

function FacturePreview({ fac, logoSrc }: { fac: FactureGroup; logoSrc: string }) {
  const tvaRows = buildTvaRows(fac.lines);

  return (
    <div className="bg-white text-black font-sans text-[10.5px] w-full">
      {/* Company Header */}
      <div className="flex items-start justify-between mb-3">
        <img src={logoSrc} alt="Logo" className="w-20 h-20 object-contain" />
        <div className="text-right text-[10px] leading-5">
          <div>{COMPANY.address}</div>
          <div>{COMPANY.phone}</div>
          <div>Matricule Fiscal : {COMPANY.mf}</div>
        </div>
      </div>

      {/* Title */}
      <div className="text-center font-bold text-[13px] border-b border-t border-black py-1 mb-3">
        Facture N° : <span className="underline">{fac.factureNumber}</span>
      </div>

      {/* Date + Client */}
      <div className="flex justify-between mb-3 gap-4">
        <div className="text-[10px] space-y-0.5">
          <div><span className="font-bold">Date :</span> {fac.date}</div>
          <div><span className="font-bold">Bon de commande :</span></div>
        </div>
        <div className="border border-gray-400 px-3 py-1.5 text-[10px] min-w-[260px]">
          <div className="font-bold text-center border-b border-gray-300 pb-0.5 mb-1">Client</div>
          <div><span className="font-bold">Code :</span> {fac.idClient}</div>
          <div><span className="font-bold">Raison sociale :</span> {fac.client}</div>
        </div>
      </div>

      {/* Products Table */}
      <table className="w-full border-collapse text-[10px] mb-3">
        <thead>
          <tr>
            <th className="border border-gray-400 px-2 py-1 text-center font-bold w-[80px]">Référence</th>
            <th className="border border-gray-400 px-2 py-1 text-center font-bold">Désignation</th>
            <th className="border border-gray-400 px-2 py-1 text-center font-bold w-[60px]">Quantité</th>
            <th className="border border-gray-400 px-2 py-1 text-center font-bold w-[60px]">TVA(%)</th>
            <th className="border border-gray-400 px-2 py-1 text-center font-bold w-[90px]">Prix Unitaire</th>
          </tr>
        </thead>
        <tbody>
          {/* BL reference row */}
          <tr>
            <td colSpan={5} className="border border-gray-300 px-2 py-1 font-bold text-[10px]">
              B.L N° : {fac.bonRef}&nbsp;&nbsp; du : {fac.date}
            </td>
          </tr>
          {fac.lines.map((line) => (
            <tr key={line.id} className="border border-gray-300">
              <td className="border border-gray-300 px-2 py-1 text-center">{line.ref}</td>
              <td className="border border-gray-300 px-2 py-1">{line.designation.trim()}</td>
              <td className="border border-gray-300 px-2 py-1 text-center">{Number(line.qte).toFixed(2)}</td>
              <td className="border border-gray-300 px-2 py-1 text-center">{line.tva.replace('%', '')}</td>
              <td className="border border-gray-300 px-2 py-1 text-right">{formatNum3(line.prix)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* TVA Breakdown + Totals side by side */}
      <div className="flex justify-between mb-4 gap-4">
        {/* TVA breakdown */}
        <table className="border-collapse text-[10px] self-start">
          <thead>
            <tr>
              <th className="border border-gray-400 px-3 py-1 font-bold text-center w-[80px]">Base</th>
              <th className="border border-gray-400 px-3 py-1 font-bold text-center w-[60px]">TVA (%)</th>
              <th className="border border-gray-400 px-3 py-1 font-bold text-center w-[80px]">Montant</th>
            </tr>
          </thead>
          <tbody>
            {tvaRows.map((r, i) => (
              <tr key={i}>
                <td className="border border-gray-300 px-3 py-0.5 text-right">{r.base > 0 ? formatNum3(r.base) : "0"}</td>
                <td className="border border-gray-300 px-3 py-0.5 text-center">{r.tva}</td>
                <td className="border border-gray-300 px-3 py-0.5 text-right">{r.montant > 0 ? formatNum3(r.montant) : "0"}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="text-[10px] w-[220px]">
          <div className="flex justify-between border border-gray-300 px-2 py-0.5">
            <span>Montant HT :</span><span className="font-bold">{formatNum3(fac.totalHt)}</span>
          </div>
          <div className="flex justify-between border-x border-b border-gray-300 px-2 py-0.5">
            <span>Montant TVA :</span><span className="font-bold">{formatNum3(fac.totalTva)}</span>
          </div>
          <div className="flex justify-between border-x border-b border-gray-300 px-2 py-0.5">
            <span>Montant TTC :</span><span className="font-bold">{formatNum3(fac.totalTtc)}</span>
          </div>
          <div className="flex justify-between border-x border-b border-gray-300 px-2 py-0.5">
            <span>Timbre :</span><span className="font-bold">{formatNum3(TIMBRE)}</span>
          </div>
          <div className="flex justify-between border border-gray-600 px-2 py-1 font-black bg-gray-50">
            <span>Net à payer :</span><span>{formatNum3(fac.netAPayer)}</span>
          </div>
        </div>
      </div>

      {/* Amount in words */}
      <div className="border border-gray-300 px-3 py-1.5 text-[10px] mb-4 italic">
        <span className="font-bold not-italic">Arrêter la présente facture à la somme de :</span>
        <span className="ml-1">{nombreEnLettres(fac.netAPayer)}</span>
      </div>

      {/* Signatures */}
      <div className="flex justify-between mt-6 text-[10px]">
        <div className="text-center">
          <div className="font-bold">Signature et Cachet</div>
          <div className="font-bold">{COMPANY.name}</div>
          <div className="mt-8 border-t border-black w-32"></div>
        </div>
        <div className="text-center">
          <div className="font-bold">Signature et Cachet</div>
          <div className="font-bold">Client</div>
          <div className="mt-8 border-t border-black w-32"></div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex justify-between mt-4 text-[9px] text-gray-500 border-t pt-1">
        <span>{fac.date}</span>
        <span>Page : 1</span>
      </div>
    </div>
  );
}

function buildFacturePrintHtml(fac: FactureGroup, logoSrc: string): string {
  const tvaRows = buildTvaRows(fac.lines);

  const productRows = fac.lines.map((line) => `
    <tr>
      <td style="border:1px solid #ccc;padding:3px 6px;text-align:center;">${line.ref}</td>
      <td style="border:1px solid #ccc;padding:3px 6px;">${line.designation.trim()}</td>
      <td style="border:1px solid #ccc;padding:3px 6px;text-align:center;">${Number(line.qte).toFixed(2)}</td>
      <td style="border:1px solid #ccc;padding:3px 6px;text-align:center;">${line.tva.replace('%','')}</td>
      <td style="border:1px solid #ccc;padding:3px 6px;text-align:right;">${formatNum3(line.prix)}</td>
    </tr>`).join("");

  const tvaTableRows = tvaRows.map((r) => `
    <tr>
      <td style="border:1px solid #ccc;padding:2px 6px;text-align:right;">${r.base > 0 ? formatNum3(r.base) : "0"}</td>
      <td style="border:1px solid #ccc;padding:2px 6px;text-align:center;">${r.tva}</td>
      <td style="border:1px solid #ccc;padding:2px 6px;text-align:right;">${r.montant > 0 ? formatNum3(r.montant) : "0"}</td>
    </tr>`).join("");

  const body = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px;">
      <img src="${logoSrc}" alt="Logo" style="width:70px;height:70px;object-fit:contain;" />
      <div style="text-align:right;font-size:10px;line-height:1.6;">
        <div>${COMPANY.address}</div>
        <div>${COMPANY.phone}</div>
        <div>Matricule Fiscal : ${COMPANY.mf}</div>
      </div>
    </div>
    <div style="text-align:center;font-weight:bold;font-size:13px;border-top:1px solid #000;border-bottom:1px solid #000;padding:4px 0;margin-bottom:12px;">
      Facture N° : <u>${fac.factureNumber}</u>
    </div>
    <div style="display:flex;justify-content:space-between;margin-bottom:12px;">
      <div style="font-size:10px;line-height:1.7;">
        <div><strong>Date :</strong> ${fac.date}</div>
        <div><strong>Bon de commande :</strong></div>
      </div>
      <div style="border:1px solid #aaa;padding:6px 10px;font-size:10px;min-width:260px;">
        <div style="font-weight:bold;text-align:center;border-bottom:1px solid #ccc;padding-bottom:2px;margin-bottom:4px;">Client</div>
        <div><strong>Code :</strong> ${fac.idClient}</div>
        <div><strong>Raison sociale :</strong> ${fac.client}</div>
      </div>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:10px;margin-bottom:12px;">
      <thead>
        <tr style="background:#f0f0f0;">
          <th style="border:1px solid #888;padding:4px 6px;text-align:center;width:80px;">Référence</th>
          <th style="border:1px solid #888;padding:4px 6px;text-align:center;">Désignation</th>
          <th style="border:1px solid #888;padding:4px 6px;text-align:center;width:65px;">Quantité</th>
          <th style="border:1px solid #888;padding:4px 6px;text-align:center;width:65px;">TVA(%)</th>
          <th style="border:1px solid #888;padding:4px 6px;text-align:center;width:100px;">Prix Unitaire</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td colspan="5" style="border:1px solid #ccc;padding:3px 6px;font-weight:bold;">
            B.L N° : ${fac.bonRef}&nbsp;&nbsp; du : ${fac.date}
          </td>
        </tr>
        ${productRows}
      </tbody>
    </table>
    <div style="display:flex;justify-content:space-between;margin-bottom:16px;gap:20px;">
      <table style="border-collapse:collapse;font-size:10px;align-self:flex-start;">
        <thead>
          <tr style="background:#f0f0f0;">
            <th style="border:1px solid #888;padding:3px 8px;text-align:center;width:80px;">Base</th>
            <th style="border:1px solid #888;padding:3px 8px;text-align:center;width:60px;">TVA (%)</th>
            <th style="border:1px solid #888;padding:3px 8px;text-align:center;width:80px;">Montant</th>
          </tr>
        </thead>
        <tbody>${tvaTableRows}</tbody>
      </table>
      <div style="font-size:10px;width:220px;">
        <div style="display:flex;justify-content:space-between;border:1px solid #ccc;padding:2px 8px;">
          <span>Montant HT :</span><strong>${formatNum3(fac.totalHt)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;border:1px solid #ccc;border-top:none;padding:2px 8px;">
          <span>Montant TVA :</span><strong>${formatNum3(fac.totalTva)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;border:1px solid #ccc;border-top:none;padding:2px 8px;">
          <span>Montant TTC :</span><strong>${formatNum3(fac.totalTtc)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;border:1px solid #ccc;border-top:none;padding:2px 8px;">
          <span>Timbre :</span><strong>${formatNum3(TIMBRE)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;border:1px solid #555;padding:3px 8px;font-weight:bold;background:#f9f9f9;">
          <span>Net à payer :</span><span>${formatNum3(fac.netAPayer)}</span>
        </div>
      </div>
    </div>
    <div style="border:1px solid #ccc;padding:6px 10px;font-size:10px;margin-bottom:16px;">
      <strong>Arrêter la présente facture à la somme de :</strong>
      <span style="font-style:italic;margin-left:4px;">${nombreEnLettres(fac.netAPayer)}</span>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:28px;font-size:10px;">
      <div style="text-align:center;">
        <div><strong>Signature et Cachet</strong></div>
        <div><strong>${COMPANY.name}</strong></div>
        <div style="margin-top:28px;border-top:1px solid #000;width:130px;"></div>
      </div>
      <div style="text-align:center;">
        <div><strong>Signature et Cachet</strong></div>
        <div><strong>Client</strong></div>
        <div style="margin-top:28px;border-top:1px solid #000;width:130px;"></div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:15px;font-size:9px;color:#666;border-top:1px solid #ddd;padding-top:4px;">
      <span>${fac.date}</span><span>Page : 1</span>
    </div>`;

  return buildPrintHtml(body, `Facture ${fac.factureNumber}`);
}

function PrintDialog({ fac, onClose }: { fac: FactureGroup; onClose: () => void }) {
  const imgRef = useRef<HTMLImageElement>(null);

  const handlePrint = () => {
    const logoSrc = imgRef.current?.src || logoImg;
    const html = buildFacturePrintHtml(fac, logoSrc);
    const win = window.open("", "_blank", "width=850,height=1100");
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); }, 600);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-primary" />
              Facture — {fac.factureNumber}
            </DialogTitle>
            <Button onClick={handlePrint} size="sm" className="flex items-center gap-2 mr-8" data-testid="btn-print-facture">
              <Printer className="w-4 h-4" />
              Imprimer
            </Button>
          </div>
        </DialogHeader>
        <div className="border rounded p-5 bg-white shadow-inner">
          <img ref={imgRef} src={logoImg} alt="" className="hidden" />
          <FacturePreview fac={fac} logoSrc={logoImg} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function FacturesPage() {
  const [search, setSearch] = useState("");
  const [selectedFac, setSelectedFac] = useState<FactureGroup | null>(null);

  const { data: lines = [], isLoading } = useQuery<FactureLine[]>({
    queryKey: ["/api/factures"],
  });

  const groups = useMemo(() => groupByFacture(lines), [lines]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return groups;
    return groups.filter(
      (g) =>
        g.factureNumber.toLowerCase().includes(q) ||
        g.client.toLowerCase().includes(q) ||
        g.bonRef.toLowerCase().includes(q) ||
        g.date.toLowerCase().includes(q)
    );
  }, [groups, search]);

  return (
    <Dashboard contentOnly>
      <div className="flex flex-col gap-4 h-full">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-black uppercase tracking-tight text-primary">Factures</h2>
            <p className="text-sm text-muted-foreground">{groups.length} facture{groups.length > 1 ? "s" : ""} au total</p>
          </div>
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              data-testid="input-search-facture"
              className="pl-9"
              placeholder="N° facture, client, N° BL, date..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="rounded-lg border bg-card overflow-hidden flex-1">
          {isLoading ? (
            <div className="flex items-center justify-center h-40 text-muted-foreground">Chargement...</div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 gap-2 text-muted-foreground">
              <Receipt className="w-10 h-10 opacity-30" />
              <p>Aucune facture trouvée</p>
            </div>
          ) : (
            <div className="overflow-y-auto max-h-[calc(100vh-220px)]">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted/80 backdrop-blur z-10">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wide">N° Facture</th>
                    <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wide">Date</th>
                    <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wide">Client</th>
                    <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wide">N° BL</th>
                    <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wide">Commercial</th>
                    <th className="text-center px-4 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wide">Lignes</th>
                    <th className="text-right px-4 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wide">Net à payer</th>
                    <th className="px-4 py-2.5"></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((fac) => (
                    <tr
                      key={fac.factureNumber}
                      data-testid={`row-facture-${fac.factureNumber}`}
                      className="border-t border-border/50 hover:bg-muted/30 transition-colors cursor-pointer"
                      onClick={() => setSelectedFac(fac)}
                    >
                      <td className="px-4 py-2.5"><span className="font-mono font-bold text-primary text-xs">{fac.factureNumber}</span></td>
                      <td className="px-4 py-2.5 text-muted-foreground text-xs">{fac.date}</td>
                      <td className="px-4 py-2.5 font-medium max-w-[200px] truncate">{fac.client}</td>
                      <td className="px-4 py-2.5"><span className="font-mono text-xs text-muted-foreground">{fac.bonRef}</span></td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">{fac.commercial}</td>
                      <td className="px-4 py-2.5 text-center"><Badge variant="secondary" className="text-xs">{fac.lines.length}</Badge></td>
                      <td className="px-4 py-2.5 text-right font-bold tabular-nums text-xs">
                        {formatNum3(fac.netAPayer)} TND
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          data-testid={`btn-open-facture-${fac.factureNumber}`}
                          variant="ghost" size="sm"
                          className="h-7 gap-1.5 text-xs"
                          onClick={(e) => { e.stopPropagation(); setSelectedFac(fac); }}
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Imprimer
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      {selectedFac && <PrintDialog fac={selectedFac} onClose={() => setSelectedFac(null)} />}
    </Dashboard>
  );
}
