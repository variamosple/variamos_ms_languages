import { isAuthenticated } from '@variamosple/variamos-security';
import { Router } from 'express';
import userLanguagesV2Router from './userLanguagesV2EntryPoints';
import { LanguageUseCase } from '../Domain/Language/LanguageUseCase';
import { RequestModel } from '../Domain/Core/Entities/RequestModel';
import { ResponseModel } from '../Domain/Core/Entities/ResponseModel';
import { UsersFilter } from '../Domain/Session/Entities/UsersFilter';
import { UsersUseCase } from '../Domain/Session/UsersUseCase';
import { requireLanguageMember, requireLanguageOwner } from './languageOwnerGuards';

export const USERS_V2_ROUTE = '/v2/users';

/** Accounts offered for sharing: a search of 3 characters or more, 10 per page. */
export const MIN_SEARCH_LENGTH = 3;
export const MAX_SEARCH_LENGTH = 100;
export const MAX_PAGE_SIZE = 10;

const usersV2Router = Router();

// Every route needs a session (EV-113, LGB-05). Accounts are returned with
// their identifier and name only, never their address.
usersV2Router.use('/:userId/languages', userLanguagesV2Router);

usersV2Router.get(
  '/shared/:languageId',
  isAuthenticated,
  requireLanguageMember('languageId', 'getSharedUsersByLanguage'),
  async (req, res) => {
    const transactionId = 'getSharedUsersByLanguage';
    try {
      const response = await new LanguageUseCase().getSharedUsersByLanguage(
        Number(req.params.languageId),
      );
      const status = response.errorCode || 200;
      res.status(status).json(response);
    } catch (error) {
      console.error('Error:', error);
      res.status(500).json(new ResponseModel(transactionId, 500, 'Internal Server Error'));
    }
  },
);

const pageNumberOf = (value: unknown): number => {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
};

const pageSizeOf = (value: unknown): number => {
  const size = Number(value);
  return Number.isInteger(size) && size > 0 ? Math.min(size, MAX_PAGE_SIZE) : MAX_PAGE_SIZE;
};

usersV2Router.get(
  '/:languageId',
  isAuthenticated,
  requireLanguageOwner('languageId', 'getUsersNotShared'),
  async (req, res) => {
    const transactionId = 'getUsersNotShared';
    const name = typeof req.query.name === 'string' ? req.query.name.trim() : '';
    if (name.length < MIN_SEARCH_LENGTH || name.length > MAX_SEARCH_LENGTH) {
      return res.status(400).json(
        new ResponseModel(
          transactionId,
          400,
          `name must have between ${MIN_SEARCH_LENGTH} and ${MAX_SEARCH_LENGTH} characters.`,
        ),
      );
    }
    try {
      const filter: UsersFilter = UsersFilter.builder()
        .setLanguageId(Number(req.params.languageId))
        .setName(name)
        .setPageNumber(pageNumberOf(req.query.pageNumber))
        .setPageSize(pageSizeOf(req.query.pageSize))
        .build();

      const request = new RequestModel<UsersFilter>(transactionId, filter);
      const response = await new UsersUseCase().getUsersNotShared(request);

      const status = response.errorCode || 200;
      res.status(status).json(response);
    } catch (error) {
      console.error('Error:', error);
      res.status(500).json(new ResponseModel(transactionId, 500, 'Internal Server Error'));
    }
  },
);

usersV2Router.post(
  '/share/:userId/:languageId',
  isAuthenticated,
  requireLanguageOwner('languageId', 'shareLanguageWithUser'),
  async (req, res) => {
    const transactionId = 'shareLanguageWithUser';
    const { languageId, userId } = req.params;
    try {
      const response = await new LanguageUseCase().shareLanguageWithUser(Number(languageId), userId);
      const status = response.errorCode || 200;
      res.status(status).json(response);
    } catch (error) {
      console.error('Error:', error);
      res.status(500).json(new ResponseModel(transactionId, 500, 'Internal Server Error'));
    }
  },
);

usersV2Router.post(
  '/unshare/:userId/:languageId',
  isAuthenticated,
  requireLanguageOwner('languageId', 'unshareLanguageWithUser'),
  async (req, res) => {
    const transactionId = 'unshareLanguageWithUser';
    const { languageId, userId } = req.params;
    try {
      const response = await new LanguageUseCase().unshareLanguageWithUser(Number(languageId), userId);
      const status = response.errorCode || 200;
      res.status(status).json(response);
    } catch (error) {
      console.error('Error:', error);
      res.status(500).json(new ResponseModel(transactionId, 500, 'Internal Server Error'));
    }
  },
);

export default usersV2Router;
