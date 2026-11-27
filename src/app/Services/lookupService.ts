// Gọi API lookups/{type} lấy danh mục để đổ vào combobox.

import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {LookupType} from '../Models/lookup';
import {ResponseBackend} from '../Models/response';
import {authHeaders} from './apiHeader';

export class LookupService {
  constructor(private http: HttpClient) {
  }

  getLookup(lookupType: LookupType): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'lookups/' + lookupType, {headers: authHeaders()});
  }
}
