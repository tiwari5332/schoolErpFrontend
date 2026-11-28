import authService from '../api/services/authService';

export class AuthApi {
  static async login(msisdn: string, password: string): Promise<any> {
    return authService.loginAdmin({ identifier: msisdn, password });
  }

  static async signup(userData: any): Promise<any> {
    return authService.registerAdmin({
      adminName: userData.name || userData.fullName || userData.adminName,
      phone: userData.phone || userData.mobileNo || userData.adminMobile,
      schoolName: userData.schoolName,
      email: userData.email || userData.emailAddress || userData.adminEmail,
      password: userData.password,
      confirmPassword: userData.confirmPassword || userData.password,
      schoolCode: userData.schoolCode,
      affiliationBoard: userData.affiliationBoard,
      schoolType: userData.schoolType,
      schoolEmail: userData.schoolEmail,
      schoolPhone: userData.schoolPhone,
      website: userData.website,
      establishedYear: userData.establishedYear,
      address: userData.address,
      city: userData.city,
      state: userData.state,
      postalCode: userData.postalCode,
      country: userData.country,
      designation: userData.designation || userData.adminDesignation,
    });
  }

  static async forgotPassword(identifier: string): Promise<any> {
    return authService.forgotPassword({ identifier });
  }

  static async resetPassword(data: { identifier: string; token: string; newPassword: string }): Promise<any> {
    return authService.resetPassword(data);
  }
}
