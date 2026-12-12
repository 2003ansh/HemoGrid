export function toDonorDto(donor) {
  return {
    id: donor._id.toString(),
    userId: donor.user.toString(),
    bloodGroup: donor.bloodGroup,
    available: donor.available,
    lastDonationDate: donor.lastDonationDate?.toISOString?.() ?? null,
    verificationStatus: donor.verificationStatus,
    verificationNote: donor.verificationNote ?? '',
    documents: (donor.documents ?? []).map((document) => ({
      id: document._id.toString(),
      documentType: document.documentType,
      originalName: document.originalName,
      submittedAt: document.submittedAt?.toISOString?.() ?? null,
    })),
    location: {
      longitude: donor.location.coordinates[0],
      latitude: donor.location.coordinates[1],
    },
    createdAt: donor.createdAt?.toISOString?.() ?? null,
    updatedAt: donor.updatedAt?.toISOString?.() ?? null,
  };
}
