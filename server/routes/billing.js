import { Router } from "express";
import { getSupabaseAdmin, supabase } from "../services/supabase.js";

const billingRouter = Router();

function accessToken(request) {
    return (request.get("authorization") || "").replace(/^Bearer\s+/i, "");
}

async function requireBillingUser(request, response) {
    const token = accessToken(request);
    if (!token) {
        response.status(401).json({ message: "Missing access token." });
        return null;
    }

    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData.user) {
        response.status(401).json({ message: "Your session has expired." });
        return null;
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: profile, error: profileError } = await supabaseAdmin
        .from("profiles")
        .select("id, role_id, sub_role_id")
        .eq("id", authData.user.id)
        .maybeSingle();

    if (profileError) throw profileError;
    if (!profile || (profile.sub_role_id !== 11 && profile.role_id !== 1)) {
        response.status(403).json({ message: "Billing workspace access is restricted to Biller accounts." });
        return null;
    }

    return { supabaseAdmin, user: authData.user, profile };
}

async function loadSimulationQueue(supabaseAdmin, userId) {
    const learning = supabaseAdmin.schema("learning");
    const { data: steps, error: stepsError } = await learning
        .from("simulation_steps")
        .select("id, encounter_id, assignment_id, status")
        .eq("student_id", userId)
        .eq("step_key", "billing")
        .eq("status", "open")
        .not("assignment_id", "is", null);

    if (stepsError) throw stepsError;
    if (!steps?.length) return [];

    const encounterIds = steps.map((step) => step.encounter_id);
    const { data: encounters, error: encountersError } = await learning
        .from("simulation_encounters")
        .select("id, case_id, classroom_id, shared_data, status")
        .in("id", encounterIds)
        .eq("status", "active");
    if (encountersError) throw encountersError;

    const activeEncounters = encounters || [];
    if (!activeEncounters.length) return [];

    const [casesResult, classroomsResult] = await Promise.all([
        learning
            .from("cases")
            .select("id, title, patient_name, patient_age, patient_sex, chief_complaint")
            .in("id", activeEncounters.map((encounter) => encounter.case_id)),
        supabaseAdmin
            .schema("school")
            .from("classrooms")
            .select("id, full_name, short_name, term")
            .in("id", activeEncounters.map((encounter) => encounter.classroom_id)),
    ]);
    if (casesResult.error) throw casesResult.error;
    if (classroomsResult.error) throw classroomsResult.error;

    const encounterById = new Map(activeEncounters.map((encounter) => [encounter.id, encounter]));
    const caseById = new Map((casesResult.data || []).map((item) => [item.id, item]));
    const classroomById = new Map((classroomsResult.data || []).map((item) => [item.id, item]));

    return steps
        .map((step) => {
            const encounter = encounterById.get(step.encounter_id);
            if (!encounter) return null;

            const patientCase = caseById.get(encounter.case_id) || {};
            const classroom = classroomById.get(encounter.classroom_id) || {};
            const sharedData = encounter.shared_data || {};

            return {
                stepId: step.id,
                assignmentId: step.assignment_id,
                encounterId: encounter.id,
                title: patientCase.title || "Untitled simulation",
                patientName: patientCase.patient_name || "Unknown patient",
                patientAge: patientCase.patient_age || null,
                patientSex: patientCase.patient_sex || null,
                chiefComplaint: sharedData.nurse?.chief_complaint || patientCase.chief_complaint || null,
                reasonForVisit: sharedData.front_desk?.reason_for_visit || null,
                classroomName: classroom.full_name || classroom.short_name || "Classroom",
                term: classroom.term || null,
                billing: sharedData.billing || {},
            };
        })
        .filter(Boolean);
}

// Load billing dashboard (claims queue, insurance providers, patient records)
billingRouter.get("/dashboard", async (request, response) => {
    try {
        const context = await requireBillingUser(request, response);
        if (!context) return;

        const { supabaseAdmin, user } = context;

        const [claimsRes, providersRes, recordsRes, simulationQueue] = await Promise.all([
            supabaseAdmin.schema('billing').from('claims').select('*').order('created_at', { ascending: false }),
            supabaseAdmin.from('insurance_providers').select('*'),
            supabaseAdmin.from('patient_records').select('*'),
            loadSimulationQueue(supabaseAdmin, user.id),
        ]);

        if (claimsRes.error) throw claimsRes.error;
        if (providersRes.error) throw providersRes.error;
        if (recordsRes.error) throw recordsRes.error;

        return response.json({
            claims: claimsRes.data || [],
            insuranceProviders: providersRes.data || [],
            patientRecords: recordsRes.data || [],
            simulationQueue,
        });
    } catch (error) {
        console.error("Error loading billing dashboard:", error);
        return response.status(500).json({ message: "Unable to load billing dashboard." });
    }
});

// PATCH /api/billing/claims/:id/status - Update claim status (e.g., 'New', 'Pending', 'Paid', 'Denied', 'Cancelled')
billingRouter.patch("/claims/:id/status", async (request, response) => {
    try {
        const context = await requireBillingUser(request, response);
        if (!context) return;

        const { supabaseAdmin } = context;
        const { id } = request.params;
        const { status } = request.body;

        const { data, error } = await supabaseAdmin
            .schema('billing')
            .from('claims')
            .update({ 
                status: status || 'Pending', 
                updated_at: new Date().toISOString() 
            })
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;
        return response.json(data);
    } catch (error) {
        console.error("Error updating claim status:", error);
        return response.status(500).json({ message: "Unable to update claim status." });
    }
});

// PATCH /api/billing/claims/:id/codes - Update CPT procedure and ICD-10 diagnosis selections
billingRouter.patch("/claims/:id/codes", async (request, response) => {
    try {
        const context = await requireBillingUser(request, response);
        if (!context) return;

        const { supabaseAdmin } = context;
        const { id } = request.params;
        const { cpt_code, icd10_code } = request.body;

        const { data, error } = await supabaseAdmin
            .schema('billing')
            .from('claims')
            .update({ 
                cpt_code, 
                icd10_code, 
                updated_at: new Date().toISOString() 
            })
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;
        return response.json(data);
    } catch (error) {
        console.error("Error updating claim codes:", error);
        return response.status(500).json({ message: "Unable to update claim coding selections." });
    }
});

export default billingRouter;
