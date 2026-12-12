import { api } from "./client";

export const adminApi = {
  users: (params) =>
    api.get("/admin/users", { params }).then((response) => response.data),
  resources: () =>
    api.get("/admin/resources").then((response) => response.data),
  auditLogs: (params) =>
    api.get("/admin/audit-logs", { params }).then((response) => response.data),
  deactivate: (id, reason) =>
    api
      .post(`/admin/users/${id}/deactivate`, { reason })
      .then((response) => response.data),
  changeRole: (id, body) =>
    api
      .patch(`/admin/users/${id}/role`, body)
      .then((response) => response.data),
  reviewDonor: (donorId, body) =>
    api
      .post(`/admin/donors/${donorId}/verification`, body)
      .then((response) => response.data),
  reviewProvider: (providerId, body) =>
    api
      .post(`/admin/providers/${providerId}/verification`, body)
      .then((response) => response.data),
  suspendProvider: (providerId, reason) =>
    api
      .post(`/admin/providers/${providerId}/suspend`, { reason })
      .then((response) => response.data),
  cancelRequest: (requestId, reason) =>
    api
      .post(`/admin/requests/${requestId}/cancel`, { reason })
      .then((response) => response.data),
};
