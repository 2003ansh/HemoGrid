function requestPayload(dto) {
  return {
    requestId: dto.id,
    category: dto.category,
    status: dto.status,
    bloodGroup: dto.bloodGroup ?? null,
    quantity: dto.quantity,
    unit: dto.unit,
    allocatedQuantity: dto.allocatedQuantity,
    updatedAt: dto.updatedAt ?? null,
  };
}

export function createRealtime() {
  let io = null;

  function emit(room, event, payload) {
    io?.to(room).emit(event, payload);
  }

  function emitRequest(dto, event) {
    const payload = requestPayload(dto);
    emit(`user:${dto.requesterId}`, event, payload);
    emit(`request:${dto.id}`, event, payload);
  }

  return {
    attach(server) {
      io = server;
    },

    requestCreated(dto) {
      emitRequest(dto, 'request:created');
    },

    requestUpdated(dto) {
      emitRequest(dto, 'request:updated');
    },

    requestMatched(dto) {
      emitRequest(dto, 'request:matched');
    },

    requestFulfilled(dto) {
      emitRequest(dto, 'request:fulfilled');
    },

    requestCancelled(dto) {
      emitRequest(dto, 'request:cancelled');
    },

    donorAvailabilityUpdated(dto) {
      emit(`user:${dto.userId}`, 'donor:availability_updated', {
        donorId: dto.id,
        available: dto.available,
        verificationStatus: dto.verificationStatus,
      });
    },

    donorVerificationUpdated(dto) {
      emit(`user:${dto.userId}`, 'donor:verification_updated', {
        donorId: dto.id,
        verificationStatus: dto.verificationStatus,
      });
    },

    donorResponded({ requestId, donorId, userId, decision }) {
      const payload = { requestId, donorId, decision };
      emit(`request:${requestId}`, 'donor:response', payload);
      emit(`user:${userId}`, 'donor:response', payload);
    },

    providerAvailabilityUpdated(dto) {
      const payload = {
        providerId: dto.id,
        verificationStatus: dto.verificationStatus,
      };
      emit(`user:${dto.userId}`, 'provider:availability_updated', payload);
      emit(`provider:${dto.id}`, 'provider:availability_updated', payload);
    },

    providerResourceUpdated({ providerId, userId, resourceType, resourceId }) {
      const payload = { providerId, resourceType, resourceId };
      emit(`user:${userId}`, 'provider:resource_updated', payload);
      emit(`provider:${providerId}`, 'provider:resource_updated', payload);
    },

    providerResponded({ requestId, providerId, decision, status }) {
      const payload = { requestId, providerId, decision, status };
      emit(`request:${requestId}`, 'provider:response', payload);
      emit(`provider:${providerId}`, 'provider:response', payload);
    },
  };
}
