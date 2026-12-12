export function toRequestDto(request) {
  return {
    id: request._id.toString(),
    requesterId: request.requester.toString(),
    category: request.category,
    quantity: request.quantity,
    unit: request.unit,
    bloodGroup: request.bloodGroup ?? null,
    urgency: request.urgency,
    requiredBy: request.requiredBy.toISOString(),
    expiresAt: request.expiresAt.toISOString(),
    location: {
      longitude: request.location.coordinates[0],
      latitude: request.location.coordinates[1],
    },
    address: request.address,
    description: request.description ?? '',
    status: request.status,
    allocatedQuantity: request.allocatedQuantity,
    remainingQuantity: Math.max(request.quantity - request.allocatedQuantity, 0),
    createdAt: request.createdAt?.toISOString?.() ?? null,
    updatedAt: request.updatedAt?.toISOString?.() ?? null,
  };
}

export function toProviderRequestDto(request, distanceMeters) {
  const dto = toRequestDto(request);
  delete dto.requesterId;
  return { ...dto, distanceMeters: distanceMeters ?? null };
}
