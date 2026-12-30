export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    REFRESH: '/auth/refresh',
  },
  VEHICLES: {
    BASE: '/vehicles',
    BY_ID: (id: string) => `/vehicles/${id}`,
    IMAGES: (vehicleId: string) => `/vehicles/${vehicleId}/images`,
    IMAGE: (vehicleId: string, imageId: string) => `/vehicles/${vehicleId}/images/${imageId}`,
    SET_PRIMARY: (vehicleId: string, imageId: string) => `/vehicles/${vehicleId}/images/${imageId}/primary`,
  },
  CLIENTS: {
    BASE: '/clients',
    BY_ID: (id: string) => `/clients/${id}`,
  },
  EMPLOYEES: {
    BASE: '/employees',
    BY_ID: (id: string) => `/employees/${id}`,
  },
  RENTALS: {
    BASE: '/rentals',
    BY_ID: (id: string) => `/rentals/${id}`,
    CHANGE_STATUS: (id: string) => `/rentals/${id}/status`,
  },
  INSPECTIONS: {
    BASE: '/inspections',
    BY_ID: (id: string) => `/inspections/${id}`,
    BY_RENTAL: (rentalId: string, type: number) => `/inspections/by-rental/${rentalId}?type=${type}`,
    ENSURE: '/inspections/ensure',
    PHOTOS: (inspectionId: string) => `/inspections/${inspectionId}/photos`,
    COMPLETE: (inspectionId: string) => `/inspections/${inspectionId}/complete`,
  },
  DAMAGE_REPORTS: {
    BASE: '/damage-reports',
    BY_ID: (id: string) => `/damage-reports/${id}`,
    ANALYZE: (reportId: string) => `/damage-reports/${reportId}/analyze`,
  },
  PROFILE: {
    BASE: '/profile',
    PASSWORD: '/profile/password',
    IMAGE: '/profile/image',
  },
} as const;
