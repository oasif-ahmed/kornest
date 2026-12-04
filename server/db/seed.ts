import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { User, Organization, LeaveRequest, LeaveBalance, LeavePolicy } from "../models";

const SALT_ROUNDS = 10;

let seedPromise: Promise<void> | null = null;

export async function seedDatabase() {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = runSeed();
  return seedPromise;
}

async function runSeed() {
  try {
    console.log("🌱 Starting Leave Management seeding...");

    // 1. Find or create Organization
    let org = await Organization.findOne({ slug: "hr-people-org" });
    if (!org) {
      org = await Organization.create({
        name: "HR & People Org",
        slug: "hr-people-org",
        ownerId: new mongoose.Types.ObjectId(),
      });
    }
    const orgId = org._id;

    // 2. Reset demo org leave data only — never wipe real tenant organizations
    await LeaveRequest.deleteMany({ organizationId: orgId });
    await LeaveBalance.deleteMany({ organizationId: orgId });
    await LeavePolicy.deleteMany({ organizationId: orgId });

    // 3. Find or create users
    const defaultPassword = await bcrypt.hash("password123", SALT_ROUNDS);

    const userDetails = [
      {
        firstName: "Sarah",
        lastName: "Mitchell",
        email: "sarah.mitchell@example.com",
        password: defaultPassword,
        role: "admin",
        title: "Product Manager",
        department: "Product",
        avatarUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150",
      },
      {
        firstName: "James",
        lastName: "Baker",
        email: "james.baker@example.com",
        password: defaultPassword,
        role: "owner",
        title: "Senior Engineer",
        department: "Engineering",
        avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150",
      },
      {
        firstName: "Priya",
        lastName: "Sharma",
        email: "priya.sharma@example.com",
        password: defaultPassword,
        role: "member",
        title: "Frontend Engineer",
        department: "Engineering",
        avatarUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150",
      },
      {
        firstName: "Kwame",
        lastName: "Asante",
        email: "kwame.asante@example.com",
        password: defaultPassword,
        role: "member",
        title: "Backend Engineer",
        department: "Engineering",
        avatarUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150",
      },
      {
        firstName: "David",
        lastName: "Chen",
        email: "david.chen@example.com",
        password: defaultPassword,
        role: "member",
        title: "DevOps Manager",
        department: "Engineering",
        avatarUrl: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150",
      },
      {
        firstName: "Carlos",
        lastName: "Rivera",
        email: "carlos.rivera@example.com",
        password: defaultPassword,
        role: "member",
        title: "Designer",
        department: "Design",
        avatarUrl: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150",
      },
      {
        firstName: "Layla",
        lastName: "Hassan",
        email: "layla.hassan@example.com",
        password: defaultPassword,
        role: "member",
        title: "Data Analyst",
        department: "Data",
        avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150",
      },
      {
        firstName: "Tom",
        lastName: "Bradley",
        email: "tom.bradley@example.com",
        password: defaultPassword,
        role: "member",
        title: "QA Engineer",
        department: "Engineering",
        avatarUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150",
      },
      {
        firstName: "Mei",
        lastName: "Zhang",
        email: "mei.zhang@example.com",
        password: defaultPassword,
        role: "member",
        title: "Frontend Engineer",
        department: "Engineering",
        avatarUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150",
      },
      {
        firstName: "Joel",
        lastName: "Mensah",
        email: "joel.mensah@example.com",
        password: defaultPassword,
        role: "member",
        title: "Backend Engineer",
        department: "Engineering",
        avatarUrl: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150",
      },
      {
        firstName: "Neha",
        lastName: "Patel",
        email: "neha.patel@example.com",
        password: defaultPassword,
        role: "member",
        title: "UX Researcher",
        department: "Design",
        avatarUrl: "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150",
      },
      {
        firstName: "Mark",
        lastName: "Jensen",
        email: "mark.jensen@example.com",
        password: defaultPassword,
        role: "member",
        title: "Product Analyst",
        department: "Product",
        avatarUrl: "https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=150",
      },
      {
        firstName: "Yuki",
        lastName: "Tanaka",
        email: "yuki.tanaka@example.com",
        password: defaultPassword,
        role: "member",
        title: "QA Engineer",
        department: "Engineering",
        avatarUrl: "https://images.unsplash.com/photo-1554151228-14d9def656e4?w=150",
      },
      {
        firstName: "Luis",
        lastName: "Herrera",
        email: "luis.herrera@example.com",
        password: defaultPassword,
        role: "member",
        title: "Systems Engineer",
        department: "Engineering",
        avatarUrl: "https://images.unsplash.com/photo-1500048993953-d23a436266cf?w=150",
      },
      {
        firstName: "Dev",
        lastName: "Anand",
        email: "dev.anand@example.com",
        password: defaultPassword,
        role: "member",
        title: "Mobile Engineer",
        department: "Engineering",
        avatarUrl: "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150",
      },
      {
        firstName: "Nina",
        lastName: "Petrov",
        email: "nina.petrov@example.com",
        password: defaultPassword,
        role: "member",
        title: "Product Designer",
        department: "Design",
        avatarUrl: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=150",
      },
      {
        firstName: "Aisha",
        lastName: "Khan",
        email: "aisha.khan@example.com",
        password: defaultPassword,
        role: "member",
        title: "Product Marketing",
        department: "Marketing",
        avatarUrl: "https://images.unsplash.com/photo-1567532939604-b6b5b0db2604?w=150",
      }
    ];

    const users: any = {};
    for (const detail of userDetails) {
      let u = await User.findOne({ email: detail.email });
      if (!u) {
        u = await User.create({
          ...detail,
          organizationId: orgId,
          emailVerified: true,
        });
      } else {
        // Update fields to match seeder profile
        u.title = detail.title;
        u.department = detail.department;
        u.avatarUrl = detail.avatarUrl;
        u.organizationId = orgId;
        await u.save();
      }
      users[detail.firstName] = u;
    }

    // Set ownerId on Org
    org.ownerId = users.James._id;
    await org.save();

    // Set manager hierarchy
    const mitchellId = users.Sarah._id;
    for (const name of Object.keys(users)) {
      if (name !== "Sarah") {
        users[name].managerId = mitchellId;
        await users[name].save();
      }
    }

    // 4. Create default leave policies
    const policies = [
      { key: "annual", label: "Annual Leave", totalDays: 10, description: "Paid time off for rest and personal activities. Entitlement 10 days/yr. Carry over: Up to 5 days. Approval: Manager." },
      { key: "sick", label: "Sick Leave", totalDays: 10, description: "Paid leave for illness and medical recovery. Entitlement 10 days/yr. Carry over: None. Approval: Auto-approved." },
      { key: "casual", label: "Casual Leave", totalDays: 5, description: "Short-notice leave for personal or urgent matters. Entitlement 5 days/yr. Carry over: None. Approval: Manager." },
      { key: "parental", label: "Parental Leave", totalDays: 90, description: "90 days maternity / 15 days paternity. Entitlement 90 days. Carry over: None. Approval: HR Review." }
    ];

    for (const p of policies) {
      await LeavePolicy.findOneAndUpdate(
        { organizationId: orgId, key: p.key },
        { ...p, organizationId: orgId },
        { upsert: true, returnDocument: "after" }
      );
    }

    // 5. Create leave balances matching policies
    // James Baker (Active User): Used: Annual 4/10, Sick 3/10, Casual 2/5
    await LeaveBalance.create({
      userId: users.James._id,
      organizationId: orgId,
      annualTotal: 10,
      annualUsed: 4,
      sickTotal: 10,
      sickUsed: 3,
      casualTotal: 5,
      casualUsed: 2,
    });

    // Seed balances for others (defaults or close to default)
    for (const name of Object.keys(users)) {
      if (name === "James") continue;
      await LeaveBalance.create({
        userId: users[name]._id,
        organizationId: orgId,
        annualTotal: 10,
        annualUsed: Math.floor(Math.random() * 4),
        sickTotal: 10,
        sickUsed: Math.floor(Math.random() * 3),
        casualTotal: 5,
        casualUsed: Math.floor(Math.random() * 2),
      });
    }

    // 6. Seed Leave Requests (to match stats and list screens exactly)
    const currentYear = new Date().getFullYear();

    // James Baker's 9 Leave Requests (Image 2 & 3 stats)
    // 3 Pending, 5 Approved, 1 Rejected = 9 Total
    const jamesRequests = [
      // Pending
      {
        userId: users.James._id,
        leaveType: "annual",
        startDate: new Date(`${currentYear}-07-21`),
        endDate: new Date(`${currentYear}-07-25`),
        totalDays: 5,
        reason: "Family vacation",
        status: "pending",
        createdAt: new Date(`${currentYear}-07-10T10:14:00`),
        approvalFlow: [
          { userId: users.Sarah._id, role: "manager", status: "pending" }
        ]
      },
      {
        userId: users.James._id,
        leaveType: "sick",
        startDate: new Date(`${currentYear}-07-17`),
        endDate: new Date(`${currentYear}-07-17`),
        totalDays: 1,
        reason: "Medical checkup",
        status: "pending",
        createdAt: new Date(`${currentYear}-07-16T08:52:00`),
        approvalFlow: [
          { userId: users.Sarah._id, role: "manager", status: "pending" }
        ]
      },
      {
        userId: users.James._id,
        leaveType: "casual",
        startDate: new Date(`${currentYear}-07-18`),
        endDate: new Date(`${currentYear}-07-18`),
        totalDays: 1,
        reason: "Personal errand",
        status: "pending",
        createdAt: new Date(`${currentYear}-07-14T15:30:00`),
        approvalFlow: [
          { userId: users.Sarah._id, role: "manager", status: "pending" }
        ]
      },
      // Approved
      {
        userId: users.James._id,
        leaveType: "annual",
        startDate: new Date(`${currentYear}-06-09`),
        endDate: new Date(`${currentYear}-06-11`),
        totalDays: 3,
        reason: "Long weekend",
        status: "approved",
        approvedBy: "Raj Mehta",
        createdAt: new Date(`${currentYear}-05-28T09:00:00`),
      },
      {
        userId: users.James._id,
        leaveType: "sick",
        startDate: new Date(`${currentYear}-05-05`),
        endDate: new Date(`${currentYear}-05-06`),
        totalDays: 2,
        reason: "Flu recovery",
        status: "approved",
        approvedBy: "Auto-approved",
        createdAt: new Date(`${currentYear}-05-05T09:00:00`),
      },
      {
        userId: users.James._id,
        leaveType: "annual",
        startDate: new Date(`${currentYear}-04-14`),
        endDate: new Date(`${currentYear}-04-18`),
        totalDays: 5,
        reason: "Holiday trip",
        status: "approved",
        approvedBy: "Raj Mehta",
        createdAt: new Date(`${currentYear}-04-01T10:00:00`),
      },
      {
        userId: users.James._id,
        leaveType: "casual",
        startDate: new Date(`${currentYear}-02-28`),
        endDate: new Date(`${currentYear}-02-28`),
        totalDays: 1,
        reason: "Bank tasks",
        status: "approved",
        approvedBy: "Raj Mehta",
        createdAt: new Date(`${currentYear}-02-25T11:00:00`),
      },
      {
        userId: users.James._id,
        leaveType: "annual",
        startDate: new Date(`${currentYear}-01-15`),
        endDate: new Date(`${currentYear}-01-16`),
        totalDays: 2,
        reason: "Short trip",
        status: "approved",
        approvedBy: "Raj Mehta",
        createdAt: new Date(`${currentYear}-01-10T09:00:00`),
      },
      // Rejected
      {
        userId: users.James._id,
        leaveType: "annual",
        startDate: new Date(`${currentYear}-03-24`),
        endDate: new Date(`${currentYear}-04-04`),
        totalDays: 10,
        reason: "Extended vacation",
        status: "rejected",
        approvedBy: "Raj Mehta",
        createdAt: new Date(`${currentYear}-03-10T14:00:00`),
      }
    ];

    for (const req of jamesRequests) {
      await LeaveRequest.create({
        ...req,
        organizationId: orgId
      });
    }

    // Other Users' Requests to populate dashboard & calendar lists
    const otherRequests = [
      // Needs Approval (Calendar Tab right sidebar)
      {
        userId: users.Aisha._id,
        leaveType: "casual",
        startDate: new Date(`${currentYear}-07-09`),
        endDate: new Date(`${currentYear}-07-11`),
        totalDays: 3,
        reason: "Family event planning",
        status: "pending",
        createdAt: new Date(`${currentYear}-07-05`),
        approvalFlow: [{ userId: users.James._id, role: "manager", status: "pending" }]
      },
      {
        userId: users.Luis._id,
        leaveType: "annual",
        startDate: new Date(`${currentYear}-08-04`),
        endDate: new Date(`${currentYear}-08-08`),
        totalDays: 5,
        reason: "Summer holiday",
        status: "pending",
        createdAt: new Date(`${currentYear}-07-11`),
        approvalFlow: [{ userId: users.James._id, role: "manager", status: "pending" }]
      },
      {
        userId: users.Yuki._id,
        leaveType: "sick",
        startDate: new Date(`${currentYear}-07-24`),
        endDate: new Date(`${currentYear}-07-25`),
        totalDays: 2,
        reason: "Medical surgery recover",
        status: "pending",
        createdAt: new Date(`${currentYear}-07-12`),
        approvalFlow: [{ userId: users.James._id, role: "manager", status: "pending" }]
      },
      // Other Pending approvals
      {
        userId: users.Priya._id,
        leaveType: "annual",
        startDate: new Date(`${currentYear}-06-30`),
        endDate: new Date(`${currentYear}-07-01`),
        totalDays: 2,
        reason: "Vacation",
        status: "approved",
        approvedBy: "HR Admin",
        createdAt: new Date(`${currentYear}-06-25`),
      },
      {
        userId: users.Kwame._id,
        leaveType: "sick",
        startDate: new Date(`${currentYear}-07-21`),
        endDate: new Date(`${currentYear}-07-22`),
        totalDays: 2,
        reason: "Doctor advised rest",
        status: "approved",
        approvedBy: "Team Lead",
        createdAt: new Date(`${currentYear}-07-20`),
      },
      {
        userId: users.Carlos._id,
        leaveType: "annual",
        startDate: new Date(`${currentYear}-07-14`),
        endDate: new Date(`${currentYear}-07-18`),
        totalDays: 5,
        reason: "Trip",
        status: "approved",
        approvedBy: "HR Admin",
        createdAt: new Date(`${currentYear}-07-10`),
      },
      {
        userId: users.Mei._id,
        leaveType: "annual",
        startDate: new Date(`${currentYear}-07-22`),
        endDate: new Date(`${currentYear}-07-24`),
        totalDays: 3,
        reason: "Annual vacation",
        status: "approved",
        approvedBy: "HR Admin",
        createdAt: new Date(`${currentYear}-07-12`),
      },
      {
        userId: users.Nina._id,
        leaveType: "parental",
        startDate: new Date(`${currentYear}-07-28`),
        endDate: new Date(`${currentYear}-08-10`),
        totalDays: 10,
        reason: "Newborn care",
        status: "approved",
        approvedBy: "HR Admin",
        createdAt: new Date(`${currentYear}-07-01`),
      },
      {
        userId: users.Dev._id,
        leaveType: "casual",
        startDate: new Date(`${currentYear}-07-30`),
        endDate: new Date(`${currentYear}-07-31`),
        totalDays: 2,
        reason: "Personal issues",
        status: "approved",
        approvedBy: "HR Admin",
        createdAt: new Date(`${currentYear}-07-25`),
      },
      {
        userId: users.Tom._id,
        leaveType: "sick",
        startDate: new Date(`${currentYear}-07-07`),
        endDate: new Date(`${currentYear}-07-09`),
        totalDays: 3,
        reason: "Fever and cold",
        status: "approved",
        approvedBy: "Team Lead",
        createdAt: new Date(`${currentYear}-07-06`),
      }
    ];

    for (const req of otherRequests) {
      await LeaveRequest.create({
        ...req,
        organizationId: orgId
      });
    }

    console.log("✅ Seed database for Leave Management complete.");
  } catch (error) {
    seedPromise = null;
    console.error("❌ Failed to seed database for Leave Management:", error);
  }
}
