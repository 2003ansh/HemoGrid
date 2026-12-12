export function toUserDto(user) {
  return {
    id: user._id.toString(),
    phone: user.phone,
    name: user.name ?? '',
    email: user.email ?? null,
    role: user.role,
    status: user.status,
    location: user.location
      ? { longitude: user.location.coordinates[0], latitude: user.location.coordinates[1] }
      : null,
    address: user.address ?? '',
    privacy: {
      sharePhoneWithProviders: user.privacy?.sharePhoneWithProviders ?? false,
      appearInDonorSearch: user.privacy?.appearInDonorSearch ?? true,
    },
    createdAt: user.createdAt?.toISOString?.() ?? null,
    updatedAt: user.updatedAt?.toISOString?.() ?? null,
  };
}
