import Dashboard from "@/pages/Dashboard";
import { useQuery } from "@tanstack/react-query";
import type { DeliveryNoteLine } from "@shared/schema";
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
import { Printer, Search, FileText, X } from "lucide-react";
import logoImg from "@assets/LOGOBranding_1771926826080.png";
import { formatNum3, COMPANY, buildPrintHtml } from "@/lib/printUtils";

type BonGroup = {
  bonNumber: string;
  date: string;
  commercial: string;
  client: string;
  idClient: string;
  factureNumber: string;
  lines: DeliveryNoteLine[];
  totalHt: number;
  totalTva: number;
  totalTtc: number;
};

function groupByBon(lines: DeliveryNoteLine[]): BonGroup[] {
  const map = new Map<string, BonGroup>();
  for (const line of lines) {
    if (!map.has(line.bonNumber)) {
      map.set(line.bonNumber, {
        bonNumber: line.bonNumber,
        date: line.date,
        commercial: line.commercial,
        client: line.client,
        idClient: line.idClient,
        factureNumber: line.factureNumber,
        lines: [],
        totalHt: 0,
        totalTva: 0,
        totalTtc: 0,
      });
    }
    const g = map.get(line.bonNumber)!;
    g.lines.push(line);
    g.totalHt += line.montantHt;
    g.totalTva += line.montantTva;
    g.totalTtc += line.montantTtc;
  }
  return Array.from(map.values()).sort((a, b) => b.bonNumber.localeCompare(a.bonNumber));
}

function BLPreview({ bon, logoSrc }: { bon: BonGroup; logoSrc: string }) {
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
        Bon de Livraison N° : <span className="underline">{bon.bonNumber}</span>
      </div>

      {/* Date + Client */}
      <div className="flex justify-between mb-3 gap-4">
        <div className="text-[10px]">
          <div><span className="font-bold">Date :</span> {bon.date}</div>
        </div>
        <div className="border border-gray-400 px-3 py-1.5 text-[10px] min-w-[260px]">
          <div className="font-bold text-center border-b border-gray-300 pb-0.5 mb-1">Client</div>
          <div><span className="font-bold">Code :</span> {bon.idClient}</div>
          <div><span className="font-bold">Raison sociale :</span> {bon.client}</div>
        </div>
      </div>

      {/* Products Table */}
      <table className="w-full border-collapse text-[10px] mb-3">
        <thead>
          <tr className="border border-gray-600">
            <th className="border border-gray-400 px-2 py-1 text-center font-bold w-[80px]">Référence</th>
            <th className="border border-gray-400 px-2 py-1 text-center font-bold">Désignation</th>
            <th className="border border-gray-400 px-2 py-1 text-center font-bold w-[60px]">Quantité</th>
            <th className="border border-gray-400 px-2 py-1 text-center font-bold w-[60px]">TVA(%)</th>
            <th className="border border-gray-400 px-2 py-1 text-center font-bold w-[90px]">Prix Unitaire</th>
          </tr>
        </thead>
        <tbody>
          {bon.lines.map((line) => (
            <>
              <tr key={`${line.id}-main`} className="border border-gray-300">
                <td className="border border-gray-300 px-2 py-1 text-center">{line.ref}</td>
                <td className="border border-gray-300 px-2 py-1">{line.designation.trim()}</td>
                <td className="border border-gray-300 px-2 py-1 text-center">{Number(line.qte).toFixed(2)}</td>
                <td className="border border-gray-300 px-2 py-1 text-center">
                  {line.tva.replace('%', '')}
                </td>
                <td className="border border-gray-300 px-2 py-1 text-right">{formatNum3(line.prix)}</td>
              </tr>
              {line.serialNumber && (
                <tr key={`${line.id}-sn`} className="border-x border-gray-300">
                  <td className="border-x border-gray-300 px-2 pb-1"></td>
                  <td className="border-x border-gray-300 px-2 pb-1 italic text-[9px] text-gray-600">{line.serialNumber}</td>
                  <td className="border-x border-gray-300 px-2 pb-1"></td>
                  <td className="border-x border-gray-300 px-2 pb-1"></td>
                  <td className="border-x border-gray-300 px-2 pb-1"></td>
                </tr>
              )}
            </>
          ))}
        </tbody>
      </table>

      {/* Totals */}
      <div className="flex justify-end mb-5">
        <div className="text-[10px] w-[200px]">
          <div className="flex justify-between border border-gray-300 px-2 py-0.5">
            <span>Montant HT :</span>
            <span className="font-bold">{formatNum3(bon.totalHt)}</span>
          </div>
          <div className="flex justify-between border-x border-b border-gray-300 px-2 py-0.5">
            <span>Montant TVA :</span>
            <span className="font-bold">{formatNum3(bon.totalTva)}</span>
          </div>
          <div className="flex justify-between border-x border-b border-gray-300 px-2 py-0.5 font-bold">
            <span>Montant TTC :</span>
            <span>{formatNum3(bon.totalTtc)}</span>
          </div>
        </div>
      </div>

      {/* Signatures */}
      <div className="flex justify-between mt-8 text-[10px]">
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
        <span>{bon.date}</span>
        <span>Page : 1</span>
      </div>
    </div>
  );
}

function buildBLPrintHtml(bon: BonGroup, logoSrc: string): string {
  const lines = bon.lines.map((line) => {
    const snRow = line.serialNumber
      ? `<tr>
          <td style="border:1px solid #ccc;padding:2px 6px;border-top:none;"></td>
          <td style="border:1px solid #ccc;padding:2px 6px;border-top:none;font-style:italic;font-size:9px;color:#555;">${line.serialNumber}</td>
          <td style="border:1px solid #ccc;padding:2px 6px;border-top:none;"></td>
          <td style="border:1px solid #ccc;padding:2px 6px;border-top:none;"></td>
          <td style="border:1px solid #ccc;padding:2px 6px;border-top:none;"></td>
        </tr>`
      : "";
    return `<tr>
      <td style="border:1px solid #ccc;padding:3px 6px;text-align:center;">${line.ref}</td>
      <td style="border:1px solid #ccc;padding:3px 6px;">${line.designation.trim()}</td>
      <td style="border:1px solid #ccc;padding:3px 6px;text-align:center;">${Number(line.qte).toFixed(2)}</td>
      <td style="border:1px solid #ccc;padding:3px 6px;text-align:center;">${line.tva.replace('%','')}</td>
      <td style="border:1px solid #ccc;padding:3px 6px;text-align:right;">${formatNum3(line.prix)}</td>
    </tr>${snRow}`;
  }).join("");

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
      Bon de Livraison N° : <u>${bon.bonNumber}</u>
    </div>
    <div style="display:flex;justify-content:space-between;margin-bottom:12px;">
      <div style="font-size:10px;"><strong>Date :</strong> ${bon.date}</div>
      <div style="border:1px solid #aaa;padding:6px 10px;font-size:10px;min-width:260px;">
        <div style="font-weight:bold;text-align:center;border-bottom:1px solid #ccc;padding-bottom:2px;margin-bottom:4px;">Client</div>
        <div><strong>Code :</strong> ${bon.idClient}</div>
        <div><strong>Raison sociale :</strong> ${bon.client}</div>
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
      <tbody>${lines}</tbody>
    </table>
    <div style="display:flex;justify-content:flex-end;margin-bottom:20px;">
      <div style="font-size:10px;width:210px;">
        <div style="display:flex;justify-content:space-between;border:1px solid #ccc;padding:2px 8px;">
          <span>Montant HT :</span><strong>${formatNum3(bon.totalHt)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;border:1px solid #ccc;border-top:none;padding:2px 8px;">
          <span>Montant TVA :</span><strong>${formatNum3(bon.totalTva)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;border:1px solid #ccc;border-top:none;padding:3px 8px;font-weight:bold;">
          <span>Montant TTC :</span><span>${formatNum3(bon.totalTtc)}</span>
        </div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:30px;font-size:10px;">
      <div style="text-align:center;">
        <div><strong>Signature et Cachet</strong></div>
        <div><strong>${COMPANY.name}</strong></div>
        <div style="margin-top:30px;border-top:1px solid #000;width:130px;"></div>
      </div>
      <div style="text-align:center;">
        <div><strong>Signature et Cachet</strong></div>
        <div><strong>Client</strong></div>
        <div style="margin-top:30px;border-top:1px solid #000;width:130px;"></div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:15px;font-size:9px;color:#666;border-top:1px solid #ddd;padding-top:4px;">
      <span>${bon.date}</span><span>Page : 1</span>
    </div>`;

  return buildPrintHtml(body, `BL ${bon.bonNumber}`);
}

function PrintDialog({ bon, onClose }: { bon: BonGroup; onClose: () => void }) {
  const imgRef = useRef<HTMLImageElement>(null);

  const handlePrint = () => {
    const logoSrc = imgRef.current?.src || logoImg;
    const html = buildBLPrintHtml(bon, logoSrc);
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
              <FileText className="w-4 h-4 text-primary" />
              Bon de Livraison — {bon.bonNumber}
            </DialogTitle>
            <Button onClick={handlePrint} size="sm" className="flex items-center gap-2 mr-8" data-testid="btn-print-bl">
              <Printer className="w-4 h-4" />
              Imprimer
            </Button>
          </div>
        </DialogHeader>
        <div className="border rounded p-5 bg-white shadow-inner">
          <img ref={imgRef} src={logoImg} alt="" className="hidden" />
          <BLPreview bon={bon} logoSrc={logoImg} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function BonsLivraisonPage() {
  const [search, setSearch] = useState("");
  const [selectedBon, setSelectedBon] = useState<BonGroup | null>(null);

  const { data: lines = [], isLoading } = useQuery<DeliveryNoteLine[]>({
    queryKey: ["/api/bons-livraison"],
  });

  const groups = useMemo(() => groupByBon(lines), [lines]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return groups;
    return groups.filter(
      (g) =>
        g.bonNumber.toLowerCase().includes(q) ||
        g.client.toLowerCase().includes(q) ||
        g.factureNumber.toLowerCase().includes(q) ||
        g.date.toLowerCase().includes(q)
    );
  }, [groups, search]);

  return (
    <Dashboard contentOnly>
      <div className="flex flex-col gap-4 h-full">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-black uppercase tracking-tight text-primary">Bons de Livraison</h2>
            <p className="text-sm text-muted-foreground">{groups.length} BL{groups.length > 1 ? "s" : ""} au total</p>
          </div>
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              data-testid="input-search-bl"
              className="pl-9"
              placeholder="N° BL, client, facture, date..."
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
              <FileText className="w-10 h-10 opacity-30" />
              <p>Aucun bon de livraison trouvé</p>
            </div>
          ) : (
            <div className="overflow-y-auto max-h-[calc(100vh-220px)]">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted/80 backdrop-blur z-10">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wide">N° BL</th>
                    <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wide">Date</th>
                    <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wide">Client</th>
                    <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wide">N° Facture</th>
                    <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wide">Commercial</th>
                    <th className="text-center px-4 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wide">Lignes</th>
                    <th className="text-right px-4 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wide">Total TTC</th>
                    <th className="px-4 py-2.5"></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((bon) => (
                    <tr
                      key={bon.bonNumber}
                      data-testid={`row-bl-${bon.bonNumber}`}
                      className="border-t border-border/50 hover:bg-muted/30 transition-colors cursor-pointer"
                      onClick={() => setSelectedBon(bon)}
                    >
                      <td className="px-4 py-2.5"><span className="font-mono font-bold text-primary text-xs">{bon.bonNumber}</span></td>
                      <td className="px-4 py-2.5 text-muted-foreground text-xs">{bon.date}</td>
                      <td className="px-4 py-2.5 font-medium max-w-[200px] truncate">{bon.client}</td>
                      <td className="px-4 py-2.5"><span className="font-mono text-xs text-muted-foreground">{bon.factureNumber}</span></td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">{bon.commercial}</td>
                      <td className="px-4 py-2.5 text-center"><Badge variant="secondary" className="text-xs">{bon.lines.length}</Badge></td>
                      <td className="px-4 py-2.5 text-right font-bold tabular-nums text-xs">{formatNum3(bon.totalTtc)} TND</td>
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          data-testid={`btn-open-bl-${bon.bonNumber}`}
                          variant="ghost" size="sm"
                          className="h-7 gap-1.5 text-xs"
                          onClick={(e) => { e.stopPropagation(); setSelectedBon(bon); }}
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
      {selectedBon && <PrintDialog bon={selectedBon} onClose={() => setSelectedBon(null)} />}
    </Dashboard>
  );
}
