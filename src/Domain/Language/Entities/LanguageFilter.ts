import { PagedModel } from "../../Core/Entities/PagedModel";

export class LanguageFilter extends PagedModel {
  constructor(
    public userId?: string,
    public name?: string,
    public status?: string,
    pageNumber?: number,
    pageSize?: number,
    /** Only these languages, by text id; every language when undefined. */
    public visibleIds?: string[]
  ) {
    super(pageNumber, pageSize);
  }

  public static builder(): LanguageFilterBuilder {
    return new LanguageFilterBuilder();
  }

  public static build(builder: LanguageFilterBuilder): LanguageFilter {
    return new LanguageFilter(
      builder.userId,
      builder.name,
      builder.status,
      builder.pageNumber,
      builder.pageSize,
      builder.visibleIds
    );
  }
}

class LanguageFilterBuilder {
  public userId?: string;
  public name?: string;
  public status?: string;
  public pageNumber?: number;
  public pageSize?: number;
  public visibleIds?: string[];

  public setUserId(userId: string): LanguageFilterBuilder {
    this.userId = userId;
    return this;
  }

  public setName(name: string): LanguageFilterBuilder {
    this.name = name;
    return this;
  }

  public setStatus(status: string): LanguageFilterBuilder {
    this.status = status;
    return this;
  }

  public setPageNumber(pageNumber: number): LanguageFilterBuilder {
    this.pageNumber = pageNumber;
    return this;
  }

  public setPageSize(pageSize: number): LanguageFilterBuilder {
    this.pageSize = pageSize;
    return this;
  }

  public setVisibleIds(visibleIds: string[]): LanguageFilterBuilder {
    this.visibleIds = visibleIds;
    return this;
  }

  public build(): LanguageFilter {
    return LanguageFilter.build(this);
  }
}
