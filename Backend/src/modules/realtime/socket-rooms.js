import { ADMIN_ROLES } from '../../constants.js';
import { EmergencyRequest } from '../emergency-requests/request.model.js';
import { Provider } from '../providers/provider.model.js';

export async function authorizeRoom({ user, roomType, id }) {
  if (roomType === 'request') {
    const request = await EmergencyRequest.findById(id);
    if (!request) {
      return null;
    }
    const owner = request.requester.toString() === user.id;
    if (
      owner ||
      ADMIN_ROLES.includes(user.role) ||
      user.role === 'DONOR' ||
      user.role === 'PROVIDER'
    ) {
      return `request:${id}`;
    }
    return null;
  }

  if (roomType === 'provider') {
    const provider = await Provider.findById(id);
    if (!provider) {
      return null;
    }
    if (provider.user.toString() === user.id || ADMIN_ROLES.includes(user.role)) {
      return `provider:${id}`;
    }
  }

  return null;
}
