import { describe, it, expect } from "vitest";
import {
  isAgencyUser,
  canEditAsAgency,
  getStakeholderRole,
  canManageStakeholders,
  canEditRequirements,
  canEditSocialHandles,
  canEditBrandAssets,
  canApproveContent,
  canUploadCreatives,
  type JwtUser,
} from "./access";

describe("access", () => {
  describe("isAgencyUser", () => {
    it("returns true for platform admin", () => {
      expect(isAgencyUser({ isPlatformAdmin: true } as JwtUser)).toBe(true);
    });
    it("returns true when agencyId is set", () => {
      expect(isAgencyUser({ isPlatformAdmin: false, agencyId: "agency-1" } as JwtUser)).toBe(true);
    });
    it("returns false when agencyId is null and not platform admin", () => {
      expect(isAgencyUser({ isPlatformAdmin: false, agencyId: null } as JwtUser)).toBe(false);
    });
    it("returns false when agencyId is empty string", () => {
      expect(isAgencyUser({ isPlatformAdmin: false, agencyId: "" } as JwtUser)).toBe(false);
    });
  });

  describe("canEditAsAgency", () => {
    it("returns true for platform admin", () => {
      expect(canEditAsAgency({ isPlatformAdmin: true } as JwtUser)).toBe(true);
    });
    it("returns false when no agencyId", () => {
      expect(canEditAsAgency({ agencyId: null } as JwtUser)).toBe(false);
    });
    it("returns false for AGENCY_VIEWER", () => {
      expect(canEditAsAgency({ agencyId: "a1", agencyRole: "AGENCY_VIEWER" } as JwtUser)).toBe(false);
    });
    it("returns true for AGENCY_EDITOR", () => {
      expect(canEditAsAgency({ agencyId: "a1", agencyRole: "AGENCY_EDITOR" } as JwtUser)).toBe(true);
    });
    it("returns true for AGENCY_ADMIN", () => {
      expect(canEditAsAgency({ agencyId: "a1", agencyRole: "AGENCY_ADMIN" } as JwtUser)).toBe(true);
    });
  });

  describe("getStakeholderRole", () => {
    it("returns role when client is in stakeholderClients", () => {
      const user = { stakeholderClients: [{ clientId: "c1", role: "CLIENT_ADMIN" }] } as JwtUser;
      expect(getStakeholderRole(user, "c1")).toBe("CLIENT_ADMIN");
    });
    it("returns null when client not in stakeholderClients", () => {
      const user = { stakeholderClients: [{ clientId: "c1", role: "CLIENT_EDITOR" }] } as JwtUser;
      expect(getStakeholderRole(user, "c2")).toBeNull();
    });
    it("returns null when stakeholderClients is empty", () => {
      expect(getStakeholderRole({ sub: "u1", agencyId: null, isPlatformAdmin: false, stakeholderClients: [] } as JwtUser, "c1")).toBeNull();
    });
  });

  describe("canManageStakeholders", () => {
    it("returns true only for CLIENT_ADMIN", () => {
      expect(canManageStakeholders("CLIENT_ADMIN")).toBe(true);
      expect(canManageStakeholders("CLIENT_EDITOR")).toBe(false);
      expect(canManageStakeholders("CLIENT_VIEWER")).toBe(false);
      expect(canManageStakeholders(null)).toBe(false);
    });
  });

  describe("canEditRequirements", () => {
    it("returns true for CLIENT_ADMIN and CLIENT_EDITOR", () => {
      expect(canEditRequirements("CLIENT_ADMIN")).toBe(true);
      expect(canEditRequirements("CLIENT_EDITOR")).toBe(true);
      expect(canEditRequirements("CLIENT_VIEWER")).toBe(false);
    });
  });

  describe("canEditSocialHandles", () => {
    it("returns true for CLIENT_ADMIN and CLIENT_EDITOR", () => {
      expect(canEditSocialHandles("CLIENT_ADMIN")).toBe(true);
      expect(canEditSocialHandles("CLIENT_EDITOR")).toBe(true);
      expect(canEditSocialHandles("CLIENT_VIEWER")).toBe(false);
    });
  });

  describe("canEditBrandAssets", () => {
    it("returns true for CLIENT_ADMIN and CLIENT_EDITOR", () => {
      expect(canEditBrandAssets("CLIENT_ADMIN")).toBe(true);
      expect(canEditBrandAssets("CLIENT_EDITOR")).toBe(true);
      expect(canEditBrandAssets("CLIENT_VIEWER")).toBe(false);
    });
  });

  describe("canApproveContent", () => {
    it("returns true only for CLIENT_ADMIN", () => {
      expect(canApproveContent("CLIENT_ADMIN")).toBe(true);
      expect(canApproveContent("CLIENT_EDITOR")).toBe(false);
      expect(canApproveContent("CLIENT_VIEWER")).toBe(false);
    });
  });

  describe("canUploadCreatives", () => {
    it("returns true for AGENCY_SUPER_ADMIN, AGENCY_ADMIN, AGENCY_EDITOR", () => {
      expect(canUploadCreatives("AGENCY_SUPER_ADMIN")).toBe(true);
      expect(canUploadCreatives("AGENCY_ADMIN")).toBe(true);
      expect(canUploadCreatives("AGENCY_EDITOR")).toBe(true);
      expect(canUploadCreatives("AGENCY_VIEWER")).toBe(false);
      expect(canUploadCreatives(undefined)).toBe(false);
    });
  });
});
