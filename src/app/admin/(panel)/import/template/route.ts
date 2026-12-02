export function GET() {
  const body = "date,task\n2026-12-27,Task 1 of the day.\n2026-12-27,Task 2 of the day.\n2026/Dec/28,Implemented SAP for customer ABC Ltd\n29/12/2026,Advised client on architecture\n";
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="tasklog-template.csv"' } });
}
