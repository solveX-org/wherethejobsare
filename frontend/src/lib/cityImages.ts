// City images from Stitch design (Googleusercontent) - professional UK city photos
export const DEFAULT_CITY_IMAGE = 'https://images.unsplash.com/photo-1486299267070-83823f5448dd?w=800&q=80';

export const cityImages: Record<string, string> = {
  // Original 10 cities
  london: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAQ0U8m2c3D0nvJQOvRnJz2iN8tsWcAqxaDD3Ufwlo6oxCn9FYFG260efkl_-Ab1wvlN1hI2sJIY6JhOkoKLeMRc6uNEY7hBx8giL21p8dnLI8CJTTxvzuvRfjHjNkw810qjichiorTGFizrOFKTBrER46PDI7e5KDOJE2C_TX-nK2LeSAe0iyh_ieoNADBv87RwtL5g2h5ZmzEXs0dku9AcGgxLZV7bnO3DVCnaPYZz14YbwOZYkeYJegB-u5RKgGy-uG5Av3WUH9h',
  manchester: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBlEOzp75hkdpv9xnHozfWbjXeU58EfUCt7wuhSf_iSAr7syJCoqr-G09tRPpwD2EM0YTdDgnSZTzPOFANWr3NAflNDMf3tDy5HlflQJDhXdXYg0oog1kwGMVMbW7BOEADeGbzf1Jge6U2JUVs0-3DCd_eAJzWI0SREX4xT817KnjOoJDeJhgaKdxOmj9Wq5TDUzxKxp5fnCr05jf-qLbXKatSg1kOKfxvdFtcjw5RYswTHUF2VlpWofCYpErTku8bfkmVowLweweKe',
  birmingham: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCOHqSX0KZl2WtHXhG71_n6mh5HgROPI-5wYfLdnSHp629Ji3wsP93rIExwcQsAHCh_yKH5Nq6Lawkq-NIm1QWmLneP_EBvRGS3_QA0oNLpqBRhSYGFj80WwrnA97pxgru8bQZj6itKS1XFKihgjAAix3EbKbHwxvqtR-2SRXRxxSaR8H2cY6E_pdy8ZcY-MdjgX2Px9Q4IaeprxkNAd7cbw95znMNPOZ5cPmeZkL2p92dcyGiL_pidqb85Q9TlD9mPy654HlUl0Yx1',
  leeds: 'https://lh3.googleusercontent.com/aida-public/AB6AXuC3780hRhL-mqzMAqGHLVfRDy29xxQSknDMZlu9WeA2qe-wSMDqWP3q5hvyEI_JqBKsl68ObvVmorzgfBgKctmpODOq-LuBD1H1FULi3BQn94Z2K7KW2aSSWqffdbaPrLlUQMJP38iHyj4PKtTYQNCKCQ8JNH8Xz8OGH3KCdkt3FBeS55M1ZNvoGUxMyNTqBzWbV27JfFlRbpzpVqEa8H0vp5yMJrInaPAgwc5s44_hIAA9hMtGLOV8bNJCgo18vtjXhWOxfUzBTD5U',
  bristol: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAj5rUR4sR-X9YaWGNseLlwL4JLKyH98kWCBUKamHVyWzy_T8wRxAjkHJk_j61GoQaOxJ_f4PrU8E3SBfiQDXxlbf1t546mQ8GLUPbztdJ6SDhBfx7znv4BVV_34jw_jRo3do44bHr3MQSd8C4199gU59vqKtaBemBYhG6WDRaQm2u2x1_YrvCBssvhXa8OtDEEpXLP3eoDZky6pdznBD18F9Q2UfSWV69BZbVI7raXnoxwS59qzL0h31FzsNpDtP-PY4GOizCTUqy-',
  cardiff: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCHs1rm6Lk2tAr-O5pC_vXELh1KxMSmeG92al_xaqRXPDh1CE8o8gAz-O3mTGywu2TSj_4OoPAm8pSTflo_rkt6H3dplVmm3ktw49NL04c3IUYEtFn_hvGeXW-D_n2Vyuyh7SRdF1DvpGcNvQQgI7izE-RxMqc8RNrXggsWWoGoTuPyjj4EEdsSCKMtjS_udRH2kkcond_ZSkb6cCRUT-Cp9JEcxgvTTuTdO8i89d7p_OXeJ33zmdg-TBY38MyGbvMGI_wYf-3Plyym',
  edinburgh: 'https://lh3.googleusercontent.com/aida-public/AB6AXuD24rPoslkdPA9lkFK08qcoQz4QWjdr9stpAPcf2Cu3YrgjRBjvxJvzkD-JDWjXADK21ZQsVESTCKCtpeOoQjMa18v19l3sfvR7jVdpRciWzx2XnqGd5jlTkp9vZAZsS6EdZea510Eu0a2zgEYMGvyjSfDhZZmzBrj9nXJFdh4kS9dOgHxYRCyxaABkBQ6HwSSjRnRQ4BAjYo-nR6qyG7c_oFfJL-dn5_4ejeiuq66kPGEgPZ8HsujfwrOIGiOlU5weDbb97IL4U5CA',
  glasgow: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBfSNECggz9Qr0BSNR7HeDlhUXThgygM3ts-LkWHX781nBJ8h_-uuuF0SyMr4o3SRtmUF2Eb1_43s-g1uW9BsfYzcbyytExogH489G89te2iuR5RZ-N-zFxJkb-r0RnWLES6tgFvppLoqhlTeaLk7m_8Ve-yASDDeoHETv0lS7lRzM1B_yDHjmVBxbz430KFOtHQf3l23S4d-xNRV7QNB9ZHmJWK0d9kbL0cPovOw0RLnpxQYgkNl5-IdZVaZJOmY9DKGD0l9KLjsmO',
  nottingham: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCXDDAFSYPESLLy-_mgEfvE4Wb6sdK0QYYMHcC04xWkxea0K4f97K5EZC6TuuCnT_ZCCUnfIGV6FoE6pxiLTxjsmgd0uMAtEM7RF6pYp1ZxynTD106pVoRWuUIkYSu3BsrOrIWASLeAuct39b0iiguWZLPf5w6DxzzvQPWp1DH6sjipokeO98q1fU85eIamu5MlM0gU7JmsndULwQhHZH4zVB2fwrdY64nHCZmBjqu6oMaybcGqms3uNsMTvVhxj5kk2eXGI3eqDyoi',
  sheffield: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDZ9ZOdqqpxs_LFmj94j8I4VvjS1FLKF3pDQydLtoVCs-4Idwj0nApISko1zX6_H8Q9boYm4z_c0Ht12dmc6IZLGgXPrNFspx62fApf68Q0l8lg9_bhCiqVpSk4hWbU6xFGptI1gV8Ac3Wwfy6gU5-I8eZ1kfv4eDAa8HE4F1NE9LtNNY6yS_nZV2tma_lAy5sMZw7z8MujLpvgQQSBvLE8tlURgk1zPqxf3AD-WR7Bu447J69zT6TNGvrDbZqw9qwiw-OjPHfnaCqT',

  // Additional 15 cities (using generic UK city images for now)
  liverpool: 'https://source.unsplash.com/featured/1600x900/?liverpool,uk',
  newcastle: 'https://images.unsplash.com/photo-1599809275671-b5942cabc7a2?w=800&q=80',
  leicester: 'https://images.unsplash.com/photo-1548013146-72479768bada?w=800&q=80',
  southampton: 'https://images.unsplash.com/photo-1526129318478-62ed807ebdf9?w=800&q=80',
  reading: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&q=80',
  cambridge: 'https://source.unsplash.com/featured/1600x900/?cambridge,uk',
  oxford: 'https://source.unsplash.com/featured/1600x900/?oxford,uk',
  brighton: 'https://source.unsplash.com/featured/1600x900/?brighton,uk',
  plymouth: 'https://source.unsplash.com/featured/1600x900/?plymouth,uk',
  'milton-keynes': 'https://source.unsplash.com/featured/1600x900/?milton+keynes,uk',
  coventry: 'https://images.unsplash.com/photo-1604537529428-15bcbeecfe4d?w=800&q=80',
  york: 'https://images.unsplash.com/photo-1590680496054-c5b07e9e6154?w=800&q=80',
  norwich: 'https://images.unsplash.com/photo-1610375461246-83df859d849d?w=800&q=80',
  bournemouth: 'https://images.unsplash.com/photo-1599751449128-eb7249c3d6b1?w=800&q=80',
  aberdeen: 'https://source.unsplash.com/featured/1600x900/?aberdeen,uk',
  sunderland: 'https://source.unsplash.com/featured/1600x900/?sunderland,uk',
  wolverhampton: 'https://source.unsplash.com/featured/1600x900/?wolverhampton,uk',
  derby: 'https://source.unsplash.com/featured/1600x900/?derby,uk',
  dundee: 'https://source.unsplash.com/featured/1600x900/?dundee,uk',
  newport: 'https://source.unsplash.com/featured/1600x900/?newport,wales',
  derry: 'https://source.unsplash.com/featured/1600x900/?derry,ireland',
  belfast: 'https://source.unsplash.com/featured/1600x900/?belfast,uk',
};

export function getCityImage(citySlug: string): string {
  return cityImages[citySlug.toLowerCase()] || DEFAULT_CITY_IMAGE;
}

export function getCityLabel(citySlug: string): string {
  const labels: Record<string, string> = {
    // Original 10 cities
    london: 'Capital Hub',
    manchester: 'Tech North',
    birmingham: 'Second City',
    leeds: 'Financial Center',
    bristol: 'Creative Hub',
    cardiff: 'Welsh Capital',
    edinburgh: 'Scotland Capital',
    glasgow: 'Cultural Heart',
    nottingham: 'East Midlands',
    sheffield: 'Steel City',

    // Additional 15 cities
    liverpool: 'Maritime City',
    newcastle: 'Tyneside Hub',
    leicester: 'East Midlands',
    southampton: 'Port City',
    reading: 'Thames Valley',
    cambridge: 'University City',
    oxford: 'Academic Hub',
    brighton: 'Seaside Tech',
    plymouth: 'Naval Port',
    'milton-keynes': 'New Town',
    coventry: 'Motor City',
    york: 'Historic City',
    norwich: 'East Anglia',
    bournemouth: 'Coastal Resort',
    aberdeen: 'Oil Capital',
    sunderland: 'Coastal City',
    wolverhampton: 'West Midlands',
    derby: 'Midlands Hub',
    dundee: 'City of Discovery',
    newport: 'Welsh Gateway',
    derry: 'Historic City',
    belfast: 'Northern Capital',
  };

  return labels[citySlug.toLowerCase()] || 'UK City';
}
