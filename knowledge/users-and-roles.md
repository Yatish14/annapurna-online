# Users and Roles Guide

This guide explains who can do what in the dashboard (the super admin, and each user's access to each module), how to add users, change their access and remove them, and how to sign in and change your password.

## The super admin and users

Everyone who signs in to the dashboard is either the super admin or a user:

- **Super admin**: the owner. There is exactly one. Can do everything in every module, and is the only one who can open **Users & roles**: add users, change their access, reset their passwords and remove them. Can't be removed.
- **User**: added by the super admin, with their own access to each module.

Your name and access are shown at the bottom of the sidebar, for example "Full access", "Read only" or "Printouts · Expenses (read only)".

## Access to each module

Each user has an access level for **Printouts** and another for the **Expense Tracker**:

- **Read & write**: see and change everything in the module. For Printouts: print customers' files, mark orders collected, pause and resume uploads, delete files early. For the Expense Tracker: bookings, payments, fuel, other expenses, repairs, FASTag, EMI, insurance, vehicles and drivers. They also see that module's **Activity** page.
- **Read only**: see everything in the module, change nothing. The buttons are still shown, greyed out; pressing one shows a short message saying why, ending with "Ask the super admin if you need access." The module's **Activity** page is greyed out too. The server refuses any change, even if a button is forced.
- **No access**: the module is hidden from them: it isn't in the sidebar or the tab bar, and its pages send them back to a page they can open.

Every user needs at least one module they can open, so both modules can't be **No access**. A user lands on the first module they can open when they sign in.

## Annapurna Assist and access

Everyone can use Annapurna Assist, but it only looks things up in the modules their access opens. Someone with no access to the Expense Tracker can't ask it about bookings, and someone with no access to Printouts can't ask about print orders. Drafts (a booking, payment, fuel entry or discount) need **Read & write** on the Expense Tracker; with **Read only**, Annapurna Assist answers questions but doesn't make drafts, and the draft buttons are greyed out.

## Signing in and out

Everyone signs in at the dashboard sign-in page with their **mobile number** and **password**. The sign-in page is linked from the website's footer. A sign-in lasts up to 7 days on that device. To sign out, press **Log out** at the bottom of the sidebar. A user who forgets their password should ask the super admin to reset it. A user who is removed, or whose password is reset, is signed out straight away.

## Adding a user (super admin only)

1. Open **Users & roles** in the sidebar.
2. In the **Add a user** panel, enter the **Full name** and **Mobile number**.
3. Under **Access**, choose **Read & write**, **Read only** or **No access** for **Printouts** and for the **Expense Tracker**. Both start as **Read only**. If both are **No access**, the form says so and won't add the user.
4. Enter a **Password** of at least 8 characters.
5. Press **Add user**.

Share the password with the new user privately. They sign in with their mobile number and that password. There can only be one super admin, so new users are always users with their own access.

## Changing a user's access (super admin only)

1. Open **Users & roles**.
2. In the **Team** list, press **Edit access** next to the user.
3. Choose the level for each module and press **Save access**.

The change applies on their next click; they stay signed in. The change, before and after, is recorded in the activity log. The super admin's own access can't be changed.

## Resetting a user's password (super admin only)

If a user forgets their password, the super admin can set a new one:

1. Open **Users & roles**.
2. In the **Team** list, press **Reset password** next to the user.
3. Enter the new password (at least 8 characters) and press **Save password**.

The user is signed out everywhere immediately. Share the new password with them privately; they use it the next time they sign in. The super admin's own forgotten password can only be reset by whoever runs the app's server.

## Removing a user (super admin only)

To remove a user, open **Users & roles**, press **Remove** next to the user in the **Team** list, and confirm. They are signed out immediately and can no longer access the dashboard. Nobody can remove the super admin. Removing a user doesn't remove their work: bookings, payments and activity entries they made stay, with their name.

## The Team list

**Users & roles** shows the **Team** list: each person's name, mobile number, their access to each module (as coloured chips: Read & write, Read only, No access), last sign-in (or "Never signed in"), when and by whom they were added, and when their password was last changed. Your own entry is marked **You**, and the super admin is marked **Super admin** with "Every module · Full access". Only the super admin can open this page; users see the menu item greyed out. Adding, removing, access changes and password resets are also recorded in the activity log.

## Changing your own password

Anyone can change their own password:

1. Click your name at the bottom of the sidebar to open **My account**.
2. Under **Change password**, enter your **Current password**.
3. Enter the **New password** (at least 8 characters) and **Type the new password again**.
4. Press **Update password**.

You stay signed in on this device; any other devices are signed out.
