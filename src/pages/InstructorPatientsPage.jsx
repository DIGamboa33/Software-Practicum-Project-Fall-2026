
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchInstructorPatients } from "../lib/api";
import Icon from "../components/Icon";
import Pagination from "../components/Pagination";

function calculateAge(dateOfBirth) {
  if (!dateOfBirth) return "Not recorded";

  const birth = new Date(
    String(dateOfBirth).slice(0, 10) + "T00:00:00"
  );

  if (Number.isNaN(birth.getTime())) return "Not recorded";

  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();

  if (
    today.getMonth() < birth.getMonth() ||
    (today.getMonth() === birth.getMonth() &&
      today.getDate() < birth.getDate())
  ) {
    age--;
  }

  return age >= 0 ? age : "Not recorded";
}

function getInitials(name) {
  return (
    (name || "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "PT"
  );
}

export default function InstructorPatientsPage() {
  const navigate = useNavigate();

  const [patients, setPatients] = useState([]);
  const [searchText, setSearchText] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [patientPage, setPatientPage] = useState(1);
  const [patientsPerPage, setPatientsPerPage] = useState(10);

  // Load patient records through the existing Instructor API.
  useEffect(() => {
    let active = true;

    async function loadPatients() {
      try {
        setLoading(true);
        setError("");

        const response = await fetchInstructorPatients();

        if (active) {
          setPatients(response.patients || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load patients.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadPatients();

    return () => {
      active = false;
    };
  }, []);

  // Search by patient name, Careflow ID, or record ID.
  const normalizedSearch = searchText.trim().toLowerCase();

  const filteredPatients = patients.filter((patient) => {
    return [
      patient.name,
      patient.careflowId,
      patient.id,
    ].some((value) =>
      String(value ?? "")
        .toLowerCase()
        .includes(normalizedSearch)
    );
  });

  const visiblePatients = filteredPatients.slice(
    (patientPage - 1) * patientsPerPage,
    patientPage * patientsPerPage
  );

  function handleSearchChange(event) {
    setSearchText(event.target.value);
    setPatientPage(1);
  }

  function clearSearch() {
    setSearchText("");
    setPatientPage(1);
  }

  function handleViewPatient(patientId) {
    navigate(
      `/instructor/patient?id=${encodeURIComponent(patientId)}`
    );
  }

  return (
    <div className="dashboard-page content-page">

      {/* PAGE HEADER */}
      <section className="page-heading">
        <div>
          <p className="section-label">Patient directory</p>

          <h1>Patients</h1>

          <p>
            Search patient records and review clinical
            information stored in Careflow.
          </p>
        </div>
      </section>

      {/* PATIENT DIRECTORY */}
      <section className="panel data-panel">

        <div className="data-panel__toolbar">
          <strong>
            {filteredPatients.length}{" "}
            {filteredPatients.length === 1
              ? "patient"
              : "patients"}
          </strong>

          <label className="table-search">
            <Icon name="search" size={16} />

            <input
              aria-label="Search patients"
              placeholder="Search patients"
              type="search"
              value={searchText}
              onChange={handleSearchChange}
            />
          </label>

          {searchText !== "" && (
            <button
              className="outline-button"
              type="button"
              onClick={clearSearch}
            >
              Clear search
            </button>
          )}
        </div>

        {/* LOADING STATE */}
        {loading && (
          <p style={{ padding: "22px" }}>
            Loading patients...
          </p>
        )}

        {/* ERROR STATE */}
        {error && (
          <p role="alert" style={{ padding: "22px" }}>
            {error}
          </p>
        )}

        {!loading && !error && (
          <>
            <div className="table-wrap admin-scroll-table">

              <table>
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Careflow ID</th>
                    <th>Age</th>
                    <th>Sex</th>
                    <th></th>
                  </tr>
                </thead>

                <tbody>
                  {filteredPatients.length === 0 && (
                    <tr>
                      <td colSpan={5}>
                        No patients found.
                      </td>
                    </tr>
                  )}

                  {visiblePatients.map((patient) => (
                    <tr key={patient.id}>

                      <td>
                        <span className="patient-avatar patient-avatar--blue">
                          {getInitials(patient.name)}
                        </span>

                        <div>
                          <strong>
                            {patient.name || "Unnamed patient"}
                          </strong>

                          <small>Patient record</small>
                        </div>
                      </td>

                      <td>
                        {patient.careflowId || "Not assigned"}
                      </td>

                      <td>
                        {calculateAge(patient.dateOfBirth)}
                      </td>

                      <td>
                        {patient.sex || "Not recorded"}
                      </td>

                      <td>
                        <button
                          className="row-action"
                          type="button"
                          aria-label={`View details for ${
                            patient.name || "Unnamed patient"
                          }`}
                          onClick={() =>
                            handleViewPatient(patient.id)
                          }
                        >
                          View Details
                        </button>
                      </td>

                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              currentPage={patientPage}
              itemLabel="patients"
              onPageChange={setPatientPage}
              onPageSizeChange={(nextPageSize) => {
                setPatientsPerPage(nextPageSize);
                setPatientPage(1);
              }}
              pageSize={patientsPerPage}
              totalItems={filteredPatients.length}
            />
          </>
        )}
      </section>
    </div>
  );
}
