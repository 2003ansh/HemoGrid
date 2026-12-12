export function evaluateClinicalEligibility() {
  return {
    medicallyEligible: false,
    clinicalEligibility: 'UNCONFIGURED',
    reason: 'Approved clinical eligibility rules have not been configured.',
  };
}

export function evaluateStructuralEligibility(donor, user) {
  const eligible = donor.available === true && user?.status === 'ACTIVE';
  return {
    structurallyEligible: eligible,
    verificationStatus: donor.verificationStatus,
    available: donor.available,
  };
}
