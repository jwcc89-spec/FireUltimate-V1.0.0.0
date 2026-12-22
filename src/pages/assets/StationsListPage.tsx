import { ModuleTable, type ModuleTableColumn } from "../../components/ModuleTable";
import { useModuleLookups, type StationLookup } from "../../moduleLookups";

export function StationsListPage() {
  const lookups = useModuleLookups();
  const rows = lookups.stationRecords;
  const columns: ModuleTableColumn<StationLookup>[] = [
    { id: "name", label: "Station", width: 180, value: (row) => row.name, render: (row) => <strong>{row.name}</strong> },
    { id: "address", label: "Address", width: 240, value: (row) => row.address, render: (row) => row.address || "—" },
    { id: "city", label: "City", width: 140, value: (row) => row.city, render: (row) => row.city || "—" },
    { id: "state", label: "State", width: 80, value: (row) => row.state, render: (row) => row.state || "—" },
  ];

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Stations</h1>
          <p>Stations from Department Details. Add or edit stations in Admin Functions &gt; Setup/Configuration.</p>
        </div>
      </header>
      <article className="panel">
        <ModuleTable
          tableId="assets-stations"
          columns={columns}
          rows={rows}
          rowKey={(row) => row.name}
          emptyText="No stations yet. An admin can add them in Setup/Configuration."
          defaultSort={{ id: "name", direction: "asc" }}
        />
      </article>
    </section>
  );
}
