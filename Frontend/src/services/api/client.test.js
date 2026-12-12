import { describe, expect, it } from 'vitest'
import { errorMessage } from './client'
import { toRequestBody } from './requests.api'

describe('API error messages', () => {
  it('prefers field errors from the backend envelope', () => {
    expect(
      errorMessage({
        response: { data: { message: 'Validation failed', errors: [{ field: 'body.phone', message: 'Phone must be in E.164 format, for example +14155550123' }] } },
      }),
    ).toBe('Phone must be in E.164 format, for example +14155550123')
  })

  it('uses the backend message when there are no field errors', () => {
    expect(errorMessage({ response: { data: { message: 'Request is not permitted' } } })).toBe('Request is not permitted')
  })

  it('has a safe generic fallback', () => {
    expect(errorMessage({})).toBe('Something went wrong. Please try again.')
  })
})

describe('emergency request body', () => {
  it('sends the backend field names and omits empty optional fields', () => {
    const body = toRequestBody({
      category: 'BLOOD',
      quantity: '2',
      unit: 'UNIT',
      bloodGroup: 'O+',
      urgency: 'HIGH',
      requiredBy: '2026-11-18T10:00',
      expiresAt: '2026-11-19T10:00',
      address: 'City hospital',
      description: '',
      longitude: '77.1',
      latitude: '28.6',
    })
    expect(body).toMatchObject({
      category: 'BLOOD',
      quantity: 2,
      unit: 'UNIT',
      bloodGroup: 'O+',
      urgency: 'HIGH',
      address: 'City hospital',
      longitude: 77.1,
      latitude: 28.6,
    })
    expect(body.description).toBeUndefined()
    expect(body.resourceType).toBeUndefined()
    expect(body.quantityUnit).toBeUndefined()
    expect(body.requiredBy).toBe(new Date('2026-11-18T10:00').toISOString())
  })
})
