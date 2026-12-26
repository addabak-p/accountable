// The delete dialogs' text against the examples in spec 2.7 (R17–R20).
import { expect, test } from 'vitest'
import { contactDeleteLines, dealDeleteLines, organizationDeleteLines } from './deleteText'

test('organization: the spec 2.7 example', () => {
  expect(
    organizationDeleteLines({
      name: 'Northwind',
      contacts_to_unlink: 3,
      deals_to_unlink: 2,
      deals_to_delete: [{ id: 9, name: 'Northwind renewal' }],
      activities_to_delete: 0,
    }),
  ).toEqual([
    'Its 3 contacts and 2 deals will stay, with no organization.',
    '1 deal with no main contact will be deleted: Northwind renewal.',
  ])
})

test('organization: singular, only one kind, and nothing at all', () => {
  expect(
    organizationDeleteLines({
      name: 'A',
      contacts_to_unlink: 1,
      deals_to_unlink: 0,
      deals_to_delete: [],
      activities_to_delete: 0,
    }),
  ).toEqual(['Its 1 contact will stay, with no organization.'])
  expect(
    organizationDeleteLines({
      name: 'A',
      contacts_to_unlink: 0,
      deals_to_unlink: 1,
      deals_to_delete: [
        { id: 1, name: 'Alpha' },
        { id: 2, name: 'Beta' },
      ],
      activities_to_delete: 0,
    }),
  ).toEqual([
    'Its 1 deal will stay, with no organization.',
    '2 deals with no main contact will be deleted: Alpha, Beta.',
  ])
  expect(
    organizationDeleteLines({
      name: 'A',
      contacts_to_unlink: 0,
      deals_to_unlink: 0,
      deals_to_delete: [],
      activities_to_delete: 0,
    }),
  ).toEqual(['It has no contacts or deals.'])
})

test('organization: the kept activities of its deleted contacts go too', () => {
  const check = { name: 'A', contacts_to_unlink: 0, deals_to_unlink: 0, deals_to_delete: [] }
  expect(organizationDeleteLines({ ...check, activities_to_delete: 1 })).toEqual([
    '1 activity kept from its deleted contacts will be deleted too.',
  ])
  expect(organizationDeleteLines({ ...check, contacts_to_unlink: 2, activities_to_delete: 3 })).toEqual([
    'Its 2 contacts will stay, with no organization.',
    '3 activities kept from its deleted contacts will be deleted too.',
  ])
})

test('contact with an organization: the spec 2.7 example', () => {
  expect(
    contactDeleteLines({
      name: 'Jane Doe',
      organization_name: 'Northwind',
      activity_count: 5,
      activities: 'kept',
      deals_to_unlink: 2,
      deals_to_delete: [],
    }),
  ).toEqual(["Their 5 activities will stay on Northwind's timeline.", 'Their 2 deals will have no main contact.'])
})

test('contact without an organization: activities go, and deals with no organization are listed', () => {
  expect(
    contactDeleteLines({
      name: 'Ben Carter',
      organization_name: null,
      activity_count: 1,
      activities: 'deleted',
      deals_to_unlink: 0,
      deals_to_delete: [{ id: 4, name: 'Consulting retainer' }],
    }),
  ).toEqual([
    'Their 1 activity will be deleted too.',
    '1 deal with no organization will be deleted: Consulting retainer.',
  ])
  expect(
    contactDeleteLines({
      name: 'X',
      organization_name: null,
      activity_count: 0,
      activities: 'deleted',
      deals_to_unlink: 0,
      deals_to_delete: [],
    }),
  ).toEqual(['They have no activities or deals.'])
})

test('deal: the spec 2.7 example, and a closed deal with one or no activities', () => {
  expect(dealDeleteLines({ name: 'Acme Rollout', activity_count: 4, is_open: true })).toEqual([
    'It has 4 activities, which will be deleted too.',
    'This deal is still open.',
  ])
  expect(dealDeleteLines({ name: 'A', activity_count: 1, is_open: false })).toEqual([
    'It has 1 activity, which will be deleted too.',
  ])
  expect(dealDeleteLines({ name: 'A', activity_count: 0, is_open: false })).toEqual(['It has no activities.'])
})
